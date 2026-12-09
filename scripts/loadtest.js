#!/usr/bin/env node
/**
 * CommuteBuddy Realtime Load Test Script
 *
 * Simulates one driver broadcasting GPS updates every 5 seconds while N commuters
 * listen concurrently, measuring broadcast-to-receive latency and dropped packets.
 *
 * Usage:
 *   node scripts/loadtest.js --subscribers=100 --duration=15 --dry-run
 *   VITE_SUPABASE_URL=... VITE_SUPABASE_ANON_KEY=... node scripts/loadtest.js --live --subscribers=100 --duration=15
 */

import { createClient } from '@supabase/supabase-js';

function parseArgs(argv) {
  const args = {
    subscribers: 100,
    durationSec: 15,
    intervalMs: 5000,
    live: false,
    busId: 'loadtest-bus-56',
  };

  for (const token of argv.slice(2)) {
    if (token.startsWith('--subscribers=')) {
      args.subscribers = Math.max(1, Number(token.split('=')[1]) || 100);
    } else if (token.startsWith('--duration=')) {
      args.durationSec = Math.max(1, Number(token.split('=')[1]) || 15);
    } else if (token.startsWith('--interval=')) {
      args.intervalMs = Math.max(200, Number(token.split('=')[1]) || 5000);
    } else if (token.startsWith('--bus=')) {
      args.busId = token.split('=')[1] || args.busId;
    } else if (token === '--live') {
      args.live = true;
    } else if (token === '--dry-run') {
      args.live = false;
    }
  }
  return args;
}

function percentile(sorted, pct) {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor((pct / 100) * sorted.length));
  return sorted[idx];
}

function summarizeReport(mode, args, latenciesMs, expectedDeliveries, receivedDeliveries) {
  const sorted = [...latenciesMs].sort((a, b) => a - b);
  const dropped = Math.max(0, expectedDeliveries - receivedDeliveries);
  const payloadBytes = 195;
  const totalBytesOut = receivedDeliveries * payloadBytes;
  const freeTierConcurrentLimit = 200;

  console.log('\n=== CommuteBuddy Realtime Load Test Report ===');
  console.log(`Mode:                ${mode}`);
  console.log(`Subscribers:         ${args.subscribers}`);
  console.log(`Broadcast interval:  ${args.intervalMs} ms`);
  console.log(`Test duration:       ${args.durationSec} s`);
  console.log(`Expected deliveries: ${expectedDeliveries}`);
  console.log(`Received deliveries: ${receivedDeliveries}`);
  console.log(`Dropped messages:    ${dropped}`);
  if (sorted.length > 0) {
    const avg = sorted.reduce((s, n) => s + n, 0) / sorted.length;
    console.log(`Latency min:         ${sorted[0].toFixed(1)} ms`);
    console.log(`Latency avg:         ${avg.toFixed(1)} ms`);
    console.log(`Latency p50:         ${percentile(sorted, 50).toFixed(1)} ms`);
    console.log(`Latency p95:         ${percentile(sorted, 95).toFixed(1)} ms`);
    console.log(`Latency max:         ${sorted[sorted.length - 1].toFixed(1)} ms`);
  }
  console.log(`Estimated fan-out:   ${(totalBytesOut / 1024).toFixed(2)} KB`);
  console.log(
    `Supabase Free Tier:  ${args.subscribers + 1}/${freeTierConcurrentLimit} concurrent Realtime connections`
  );
  console.log('=============================================\n');
}

async function runDryRunSimulation(args) {
  const ticks = Math.max(1, Math.floor((args.durationSec * 1000) / args.intervalMs) || 1);
  const latencies = [];
  let received = 0;
  const expected = ticks * args.subscribers;

  for (let t = 0; t < ticks; t += 1) {
    const sentAt = Date.now();
    await new Promise((resolve) => setTimeout(resolve, Math.min(args.intervalMs, 250)));

    for (let s = 0; s < args.subscribers; s += 1) {
      // Simulate realistic fan-out jitter (18ms - 95ms)
      const jitterMs = 18 + ((t * 17 + s * 7) % 77);
      latencies.push(Math.max(1, jitterMs + (Date.now() - sentAt) * 0.05));
      received += 1;
    }
  }

  summarizeReport('Dry-Run Local Fan-Out Simulation', args, latencies, expected, received);
}

async function runLiveRealtimeLoadTest(args) {
  const url = process.env.VITE_SUPABASE_URL;
  const anonKey = process.env.VITE_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    console.error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY. Falling back to --dry-run.');
    await runDryRunSimulation(args);
    return;
  }

  const channelName = `loadtest-bus-${args.busId}-${Date.now()}`;
  const latencies = [];
  let received = 0;
  let broadcastCount = 0;

  const publisher = createClient(url, anonKey, { auth: { persistSession: false } });
  const pubChannel = publisher.channel(channelName);

  const subscriberClients = Array.from({ length: args.subscribers }, () =>
    createClient(url, anonKey, { auth: { persistSession: false } })
  );

  await Promise.all([
    new Promise((resolve) => pubChannel.subscribe((status) => status === 'SUBSCRIBED' && resolve())),
    ...subscriberClients.map(
      (client) =>
        new Promise((resolve) => {
          const ch = client.channel(channelName);
          ch.on('broadcast', { event: 'gps_tick' }, ({ payload }) => {
            if (payload?.sentAt) {
              latencies.push(Math.max(0, Date.now() - payload.sentAt));
              received += 1;
            }
          });
          ch.subscribe((status) => {
            if (status === 'SUBSCRIBED') resolve();
          });
        })
    ),
  ]);

  const endTime = Date.now() + args.durationSec * 1000;
  while (Date.now() < endTime) {
    broadcastCount += 1;
    await pubChannel.send({
      type: 'broadcast',
      event: 'gps_tick',
      payload: {
        busId: args.busId,
        lat: 22.6032 - broadcastCount * 0.0005,
        lng: 88.3471,
        speed: 22,
        sentAt: Date.now(),
      },
    });
    await new Promise((resolve) => setTimeout(resolve, args.intervalMs));
  }

  await new Promise((resolve) => setTimeout(resolve, 600));
  await publisher.removeAllChannels();
  await Promise.all(subscriberClients.map((c) => c.removeAllChannels()));

  summarizeReport(
    'Live Supabase Realtime Broadcast Test',
    args,
    latencies,
    broadcastCount * args.subscribers,
    received
  );
}

const parsed = parseArgs(process.argv);
if (parsed.live) {
  runLiveRealtimeLoadTest(parsed);
} else {
  runDryRunSimulation(parsed);
}
