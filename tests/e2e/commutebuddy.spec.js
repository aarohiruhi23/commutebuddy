import { expect, test } from '@playwright/test';

async function installNetworkAndBrowserMocks(page) {
  await page.route('https://nominatim.openstreetmap.org/**', async (route) => {
    const url = route.request().url();
    if (url.includes('/reverse')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          display_name: 'Salkia School Road, Howrah, West Bengal',
          address: { suburb: 'Salkia', city: 'Howrah' },
          lat: '22.6032',
          lon: '88.3471',
        }),
      });
      return;
    }

    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([
        {
          place_id: 101,
          display_name: 'Salkia, Howrah, West Bengal',
          lat: '22.6032',
          lon: '88.3471',
        },
        {
          place_id: 102,
          display_name: 'Esplanade, Kolkata, West Bengal',
          lat: '22.5649',
          lon: '88.3519',
        },
      ]),
    });
  });

  // Stub map tiles so offline/sandboxed CI never hangs waiting for external tile servers
  await page.route('https://*.tile.openstreetmap.org/**', async (route) => {
    const transparentPng = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
      'base64'
    );
    await route.fulfill({
      status: 200,
      contentType: 'image/png',
      body: transparentPng,
    });
  });

  // Never allow E2E tests to talk to live production Supabase instances
  await page.route('https://*.supabase.co/**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([]),
    });
  });

  await page.addInitScript(() => {
    const mockPosition = {
      coords: {
        latitude: 22.6032,
        longitude: 88.3471,
        accuracy: 18,
        speed: 6.2,
        heading: 165,
      },
      timestamp: Date.now(),
    };

    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: (success) => {
          setTimeout(() => success(mockPosition), 20);
        },
        watchPosition: (success) => {
          setTimeout(() => success(mockPosition), 20);
          return 1;
        },
        clearWatch: () => {},
      },
    });
  });
}

async function enterDemoDashboard(page) {
  await page.goto('/login');
  await page.getByRole('button', { name: /continue in demo mode/i }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

/**
 * Navigates via React Router links (without triggering a full page reload)
 * so in-memory React session/state persists across pages on mobile, tablet, and desktop.
 */
async function navigateSpa(page, path) {
  const directLink = page.locator(`a[href="${path}"]:visible`).first();
  if ((await directLink.count()) > 0) {
    await directLink.click();
    await expect(page).toHaveURL(new RegExp(`${path.replace('/', '\\/')}$`));
    return;
  }

  const dashLink = page.locator('a[href="/dashboard"]:visible').first();
  await dashLink.click();
  await expect(page).toHaveURL(/\/dashboard/);
  await page.locator(`a[href="${path}"]:visible`).first().click();
  await expect(page).toHaveURL(new RegExp(`${path.replace('/', '\\/')}$`));
}

test.describe('CommuteBuddy Critical Journeys', () => {
  test('1. Auth flow, legal draft pages, and 404 recovery', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await installNetworkAndBrowserMocks(page);

    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText(/simplified/i);

    await page.goto('/privacy');
    await expect(page.getByText(/draft/i).first()).toBeVisible();
    await expect(page.getByText(/legal professional/i).first()).toBeVisible();

    await page.goto('/terms');
    await expect(page.getByText(/legal professional/i).first()).toBeVisible();

    await page.goto('/contact');
    await expect(page.getByRole('heading', { name: /contact/i })).toBeVisible();

    await page.goto('/non-existent-route-check');
    await expect(page.getByText('404')).toBeVisible();

    // Registration validation
    await page.goto('/register');
    await page.getByLabel('Full Name').fill('Aarohi Sen');
    await page.getByLabel('Email Address').fill('aarohi@example.com');
    await page.getByLabel('Password', { exact: true }).fill('secret123');
    await page.getByLabel('Confirm Password').fill('mismatch');
    await page.getByRole('button', { name: /create account/i }).click();
    await expect(page.getByText(/passwords do not match/i)).toBeVisible();

    // Demo login & logout via SPA navigation
    await enterDemoDashboard(page);
    await navigateSpa(page, '/profile');
    await page.getByRole('button', { name: /log out/i }).click();
    await expect(page).toHaveURL(/\/login|\/$/);

    expect(errors).toEqual([]);
  });

  test('2. Plan journey, search routes, view route details, and save trip', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await installNetworkAndBrowserMocks(page);
    await enterDemoDashboard(page);

    await navigateSpa(page, '/plan');
    await page.getByRole('button', { name: /use my current location/i }).click();
    await expect(page.getByText(/why we ask for your location/i)).toBeVisible();
    await page.getByRole('button', { name: /allow & detect location/i }).click();
    await expect(page.getByText(/current location detected|coordinates captured/i)).toBeVisible();

    await page.getByRole('button', { name: /find routes/i }).click();
    await expect(page).toHaveURL(/\/routes/);
    await expect(page.getByText(/bus 56/i).first()).toBeVisible();

    await page.getByRole('button', { name: /cheapest/i }).click();
    await page
      .getByRole('button', { name: /select/i })
      .first()
      .click();

    await expect(page).toHaveURL(/\/route-details/);
    await expect(page.getByText(/step-by-step journey/i)).toBeVisible();

    await page.getByLabel(/save this journey/i).fill('Morning Pilot Commute');
    await page.getByRole('button', { name: /save this route/i }).click();
    await expect(page.getByText(/saved "morning pilot commute"/i)).toBeVisible();

    await navigateSpa(page, '/saved');
    await expect(page.getByText('Morning Pilot Commute')).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('3. Live bus tracking map, accessible corridor stop selection, and delay simulation', async ({
    page,
  }) => {
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await installNetworkAndBrowserMocks(page);
    await enterDemoDashboard(page);

    await navigateSpa(page, '/track');
    await expect(page.getByRole('region', { name: /interactive live map/i })).toBeVisible({
      timeout: 15_000,
    });

    // Keyboard-accessible corridor stop selection updates boarding stop
    await page.getByRole('button', { name: /howrah station complex/i }).click();
    await expect(page.locator('#boarding-stop-select')).toHaveValue('stop_4');

    // Toggle simulated delayed status
    await page.getByRole('button', { name: /simulate: delayed signal/i }).click();
    await expect(page.getByText('Delayed signal').first()).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('4. Notifications scheduling, preference toggles, and inbox read actions', async ({
    page,
  }) => {
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await installNetworkAndBrowserMocks(page);
    await enterDemoDashboard(page);

    await navigateSpa(page, '/notifications');
    await page.getByRole('button', { name: /add bus alert/i }).click();
    await page.getByRole('button', { name: /save bus alert/i }).click();
    await expect(page.getByText(/scheduled bus alerts/i)).toBeVisible();

    // Toggle Delay alerts switch
    const delaySwitch = page.getByRole('switch', { name: /delay alerts/i });
    const initialChecked = await delaySwitch.getAttribute('aria-checked');
    await delaySwitch.click();
    await expect(delaySwitch).toHaveAttribute(
      'aria-checked',
      initialChecked === 'true' ? 'false' : 'true'
    );

    // Mark all read in inbox
    const markAllBtn = page.getByRole('button', { name: /mark all read/i });
    if (await markAllBtn.isVisible()) {
      await markAllBtn.click();
    }

    expect(errors).toEqual([]);
  });

  test('5. Community reports validation and submission flow', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await installNetworkAndBrowserMocks(page);
    await enterDemoDashboard(page);

    await navigateSpa(page, '/track');
    await page
      .getByRole('button', { name: /^report$/i })
      .first()
      .click();

    await page
      .getByPlaceholder(/traffic jam near bridge entrance/i)
      .fill('Check https://spam.example');
    await page.getByRole('button', { name: /submit community report/i }).click();
    await expect(page.getByText(/links and website urls are not allowed/i)).toBeVisible();

    await page
      .getByPlaceholder(/traffic jam near bridge entrance/i)
      .fill('Standing room only near Golabari Crossing.');
    await page.getByRole('button', { name: /submit community report/i }).click();

    await expect(page.getByText(/standing room only near golabari crossing/i)).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('6. Driver GPS sharing page renders cleanly in demo fallback mode', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await installNetworkAndBrowserMocks(page);

    await page.goto('/driver');
    await expect(page.getByRole('heading', { name: /driver gps sharing/i })).toBeVisible();
    await expect(
      page.getByText(/browsers cannot reliably track location when the screen is off/i)
    ).toBeVisible();
    await expect(page.getByText(/demo mode/i).first()).toBeVisible();

    expect(errors).toEqual([]);
  });
});
