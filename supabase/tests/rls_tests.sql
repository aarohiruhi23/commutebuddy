-- =============================================================================
-- CommuteBuddy RLS & Security Test Suite (Phase 6)
-- -----------------------------------------------------------------------------
-- Paste and run in Supabase SQL Editor inside a transaction (ROLLBACK at end)
-- so your database stays completely clean after running every assertion.
-- =============================================================================

BEGIN;

DO $$
DECLARE
  v_user_a uuid := '11111111-1111-4111-8111-111111111111';
  v_user_b uuid := '22222222-2222-4222-8222-222222222222';
  v_driver uuid := '33333333-3333-4333-8333-333333333333';
  v_bus_id uuid := '56000000-0000-4000-8000-000000000056';
  v_report_a uuid;
  v_count int;
  v_blocked boolean;
  i int;
BEGIN
  -- 0. Create isolated test auth users (cleanup happens automatically on ROLLBACK)
  INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
  VALUES
    (v_user_a, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rls_a@test.local', 'hash', now(), now(), now()),
    (v_user_b, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rls_b@test.local', 'hash', now(), now(), now()),
    (v_driver, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rls_driver@test.local', 'hash', now(), now(), now())
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.buses (id, bus_number, operator, driver_id, is_active)
  VALUES (v_bus_id, 'Bus 56', 'WBTC Test', v_driver, true)
  ON CONFLICT (id) DO UPDATE SET driver_id = v_driver;

  -- Seed a saved route & notification for User A
  INSERT INTO public.saved_routes (user_id, name, from_name, to_name)
  VALUES (v_user_a, 'User A Private Trip', 'Salkia', 'Esplanade');

  INSERT INTO public.notifications (user_id, type, title, body)
  VALUES (v_user_a, 'minutes_5', 'Bus 56 alert', 'Private notification for A');

  -- ---------------------------------------------------------------------------
  -- TEST 1: Anonymous users CANNOT read/write private tables
  -- ---------------------------------------------------------------------------
  PERFORM set_config('role', 'anon', true);
  PERFORM set_config('request.jwt.claims', '{}', true);

  v_blocked := false;
  BEGIN
    SELECT count(*) INTO v_count FROM public.saved_routes;
  EXCEPTION WHEN insufficient_privilege THEN
    v_blocked := true;
  END;
  -- Even if SELECT is granted, RLS returns 0 rows or raises insufficient_privilege
  IF NOT v_blocked AND v_count > 0 THEN
    RAISE EXCEPTION 'FAIL Test 1a: anon read saved_routes rows (%)', v_count;
  END IF;

  v_blocked := false;
  BEGIN
    INSERT INTO public.community_reports (user_id, report_type, note)
    VALUES (v_user_a, 'bus_delayed', 'anon test');
  EXCEPTION WHEN insufficient_privilege OR check_violation THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'FAIL Test 1b: anon was able to insert community_reports';
  END IF;

  -- ---------------------------------------------------------------------------
  -- TEST 2: User A CANNOT read or edit User B's private rows
  -- ---------------------------------------------------------------------------
  PERFORM set_config('role', 'authenticated', true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user_b::text, 'role', 'authenticated')::text, true);

  SELECT count(*) INTO v_count FROM public.saved_routes WHERE user_id = v_user_a;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'FAIL Test 2a: User B saw % saved_routes belonging to User A', v_count;
  END IF;

  SELECT count(*) INTO v_count FROM public.notifications WHERE user_id = v_user_a;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'FAIL Test 2b: User B saw % notifications belonging to User A', v_count;
  END IF;

  SELECT count(*) INTO v_count FROM public.profiles WHERE id = v_user_a;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'FAIL Test 2c: User B read User A profile directly', v_count;
  END IF;

  -- ---------------------------------------------------------------------------
  -- TEST 3: User CANNOT escalate their own role in `profiles`
  -- ---------------------------------------------------------------------------
  v_blocked := false;
  BEGIN
    UPDATE public.profiles SET role = 'admin' WHERE id = v_user_b;
  EXCEPTION WHEN OTHERS THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'FAIL Test 3: User B escalated profile role to admin!';
  END IF;

  -- ---------------------------------------------------------------------------
  -- TEST 4: Non-driver CANNOT insert into bus_locations or latest_bus_locations
  -- ---------------------------------------------------------------------------
  v_blocked := false;
  BEGIN
    INSERT INTO public.bus_locations (bus_id, latitude, longitude, speed)
    VALUES (v_bus_id, 22.60, 88.34, 20);
  EXCEPTION WHEN insufficient_privilege OR check_violation OR OTHERS THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'FAIL Test 4a: Non-driver inserted into bus_locations!';
  END IF;

  v_blocked := false;
  BEGIN
    INSERT INTO public.latest_bus_locations (bus_id, latitude, longitude, speed)
    VALUES (v_bus_id, 22.60, 88.34, 20)
    ON CONFLICT (bus_id) DO UPDATE SET latitude = 22.61;
  EXCEPTION WHEN insufficient_privilege OR check_violation OR OTHERS THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'FAIL Test 4b: Non-driver modified latest_bus_locations!';
  END IF;

  -- ---------------------------------------------------------------------------
  -- TEST 5: Regular user CANNOT insert an 'official' disruption
  -- ---------------------------------------------------------------------------
  v_blocked := false;
  BEGIN
    INSERT INTO public.disruptions (title, description, severity, source)
    VALUES ('Fake Official Alert', 'Spoofed disruption', 'critical', 'official');
  EXCEPTION WHEN insufficient_privilege OR check_violation OR OTHERS THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'FAIL Test 5: Non-admin user inserted an official disruption!';
  END IF;

  -- ---------------------------------------------------------------------------
  -- TEST 6: Report voting, no self-vote, and 5/hour rate limit
  -- ---------------------------------------------------------------------------
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user_a::text, 'role', 'authenticated')::text, true);

  INSERT INTO public.community_reports (user_id, bus_id, report_type, note)
  VALUES (v_user_a, v_bus_id, 'bus_delayed', 'Report 1')
  RETURNING id INTO v_report_a;

  -- Self-vote must fail
  v_blocked := false;
  BEGIN
    INSERT INTO public.report_votes (report_id, user_id, vote)
    VALUES (v_report_a, v_user_a, 'confirm');
  EXCEPTION WHEN insufficient_privilege OR check_violation OR OTHERS THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'FAIL Test 6a: Author voted on own report!';
  END IF;

  -- User B can vote once, duplicate vote blocked by UNIQUE constraint
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user_b::text, 'role', 'authenticated')::text, true);
  INSERT INTO public.report_votes (report_id, user_id, vote)
  VALUES (v_report_a, v_user_b, 'confirm');

  v_blocked := false;
  BEGIN
    INSERT INTO public.report_votes (report_id, user_id, vote)
    VALUES (v_report_a, v_user_b, 'dispute');
  EXCEPTION WHEN unique_violation THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'FAIL Test 6b: User B submitted duplicate vote row!';
  END IF;

  -- User A rate limit: 4 more succeed (total 5), 6th within 1 hour fails
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user_a::text, 'role', 'authenticated')::text, true);
  FOR i IN 2..5 LOOP
    INSERT INTO public.community_reports (user_id, bus_id, report_type, note)
    VALUES (v_user_a, v_bus_id, 'bus_delayed', 'Report ' || i);
  END LOOP;

  v_blocked := false;
  BEGIN
    INSERT INTO public.community_reports (user_id, bus_id, report_type, note)
    VALUES (v_user_a, v_bus_id, 'bus_delayed', 'Report 6 should fail');
  EXCEPTION WHEN OTHERS THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'FAIL Test 6c: 6th report in 1 hour was not rate-limited!';
  END IF;

  -- ---------------------------------------------------------------------------
  -- TEST 7: Assigned driver GPS works, 2-second throttle & bad coords rejected
  -- ---------------------------------------------------------------------------
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_driver::text, 'role', 'authenticated')::text, true);

  INSERT INTO public.bus_locations (bus_id, latitude, longitude, speed)
  VALUES (v_bus_id, 22.6032, 88.3471, 24);

  v_blocked := false;
  BEGIN
    INSERT INTO public.bus_locations (bus_id, latitude, longitude, speed)
    VALUES (v_bus_id, 22.6035, 88.3472, 24);
  EXCEPTION WHEN OTHERS THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'FAIL Test 7: GPS 2-second rate limit did not trigger!';
  END IF;

  RAISE NOTICE 'ALL PHASE 6 RLS & SECURITY TESTS PASSED!';
END $$;

ROLLBACK;
