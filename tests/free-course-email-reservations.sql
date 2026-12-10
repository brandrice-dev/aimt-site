-- Run only against an isolated local database after the two free-course migrations.
-- Synthetic data. No provider calls. All test writes are rolled back.
begin;

insert into public.free_tool_leads (id, email, first_name, tool) values
  ('11111111-1111-4111-8111-111111111111', 'one@example.test', 'Example', 'glp1-hair-shift'),
  ('22222222-2222-4222-8222-222222222222', 'two@example.test', 'Example', 'glp1-hair-shift'),
  ('33333333-3333-4333-8333-333333333333', 'three@example.test', 'Example', 'head-spa-launch-accelerator'),
  ('44444444-4444-4444-8444-444444444444', 'old-tool@example.test', 'Example', 'service-cost'),
  ('55555555-5555-4555-8555-555555555555', 'old-blueprint@example.test', 'Example', 'first-service-blueprint');
insert into public.free_course_access_grants (id, lead_id, course, token_hash) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '11111111-1111-4111-8111-111111111111', 'glp1-hair-shift', repeat('a', 64)),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '22222222-2222-4222-8222-222222222222', 'glp1-hair-shift', repeat('b', 64)),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', '33333333-3333-4333-8333-333333333333', 'head-spa-launch-accelerator', repeat('c', 64));

do $$
declare
  v_result jsonb;
  v_send_id uuid;
  v_table text;
  v_role text;
  v_before bigint;
begin
  assert (select not enabled and max_daily_emails = 0 and max_total_emails = 0 and total_reserved = 0 from public.free_course_email_config), 'must start disabled with zero caps';
  v_result := public.claim_free_course_return_email('11111111-1111-4111-8111-111111111111', 'glp1-hair-shift', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
  assert v_result->>'status' = 'disabled', 'default off';
  assert (select count(*) = 0 from public.free_course_email_sends), 'disabled claim must not reserve';

  update public.free_course_email_config set enabled = true;
  v_result := public.claim_free_course_return_email('11111111-1111-4111-8111-111111111111', 'glp1-hair-shift', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
  assert v_result->>'status' = 'rate_limited', 'enabled alone must not bypass zero caps';

  update public.free_course_email_config set max_daily_emails = 1, max_total_emails = 2;
  v_result := public.claim_free_course_return_email('11111111-1111-4111-8111-111111111111', 'glp1-hair-shift', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
  assert v_result->>'status' = 'reserved', 'eligible request reserves';
  v_send_id := (v_result->>'send_id')::uuid;
  assert (select total_reserved = 1 and daily_reserved = 1 from public.free_course_email_config), 'both budgets reserved atomically';
  v_result := public.claim_free_course_return_email('11111111-1111-4111-8111-111111111111', 'glp1-hair-shift', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
  assert v_result->>'status' = 'already_requested', 'duplicate request does not get another lease';
  v_result := public.claim_free_course_return_email('22222222-2222-4222-8222-222222222222', 'glp1-hair-shift', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
  assert v_result->>'status' = 'rate_limited', 'daily budget covers different leads';
  assert (select total_reserved = 1 from public.free_course_email_config), 'denied requests do not consume budget';

  update public.free_course_email_sends set status = 'sent', provider_id = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd' where id = v_send_id;
  v_result := public.claim_free_course_return_email('11111111-1111-4111-8111-111111111111', 'glp1-hair-shift', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
  assert v_result->>'status' = 'already_requested', 'successful send still enforces rolling resend window';

  update public.free_course_email_config set reserved_utc_date = ((now() at time zone 'UTC')::date - 1), daily_reserved = 99;
  v_result := public.claim_free_course_return_email('22222222-2222-4222-8222-222222222222', 'glp1-hair-shift', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
  assert v_result->>'status' = 'reserved', 'new UTC day resets daily counter';
  assert (select total_reserved = 2 and daily_reserved = 1 from public.free_course_email_config), 'new day preserves total cap';
  update public.free_course_email_config set max_daily_emails = 100;
  v_result := public.claim_free_course_return_email('33333333-3333-4333-8333-333333333333', 'head-spa-launch-accelerator', 'cccccccc-cccc-4ccc-8ccc-cccccccccccc');
  assert v_result->>'status' = 'rate_limited', 'total budget covers both courses and later days';

  update public.free_course_email_config set max_total_emails = 100;
  update public.free_course_email_sends set reserved_at = now() - interval '2 hours', resend_window = resend_window - interval '2 hours' where id = v_send_id;
  v_result := public.claim_free_course_return_email('11111111-1111-4111-8111-111111111111', 'glp1-hair-shift', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
  assert v_result->>'status' = 'reserved', 'explicit request can resend after a resolved attempt and 60 minutes';
  v_send_id := (v_result->>'send_id')::uuid;
  update public.free_course_email_sends set status = 'uncertain', reserved_at = now() - interval '2 days', resend_window = resend_window - interval '2 days' where id = v_send_id;
  v_result := public.claim_free_course_return_email('11111111-1111-4111-8111-111111111111', 'glp1-hair-shift', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
  assert v_result->>'status' = 'already_requested', 'uncertain stays blocked beyond resend and provider idempotency windows';
  update public.free_course_email_sends set status = 'reserved' where id = v_send_id;
  v_result := public.claim_free_course_return_email('11111111-1111-4111-8111-111111111111', 'glp1-hair-shift', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
  assert v_result->>'status' = 'already_requested', 'abandoned reservation also remains blocked';
  update public.free_course_email_sends set status = 'failed' where id = v_send_id;
  v_result := public.claim_free_course_return_email('11111111-1111-4111-8111-111111111111', 'glp1-hair-shift', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
  assert v_result->>'status' = 'reserved', 'operator-resolved definitive failure may be requested again after the window';

  select total_reserved into v_before from public.free_course_email_config;
  v_result := public.claim_free_course_return_email('33333333-3333-4333-8333-333333333333', 'glp1-hair-shift', 'cccccccc-cccc-4ccc-8ccc-cccccccccccc');
  assert v_result->>'status' = 'not_configured', 'grant cannot be reused for a different course';
  update public.free_course_access_grants set revoked_at = now() where id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
  v_result := public.claim_free_course_return_email('33333333-3333-4333-8333-333333333333', 'head-spa-launch-accelerator', 'cccccccc-cccc-4ccc-8ccc-cccccccccccc');
  assert v_result->>'status' = 'not_configured', 'revoked grant cannot authorize email';
  update public.free_course_access_grants set revoked_at = null, created_at = now() - interval '91 days', expires_at = now() - interval '1 day' where id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
  v_result := public.claim_free_course_return_email('33333333-3333-4333-8333-333333333333', 'head-spa-launch-accelerator', 'cccccccc-cccc-4ccc-8ccc-cccccccccccc');
  assert v_result->>'status' = 'not_configured', 'expired grant cannot authorize email';
  assert (select total_reserved = v_before from public.free_course_email_config), 'invalid requests do not reserve';

  foreach v_table in array array['free_course_access_grants', 'free_course_email_config', 'free_course_email_sends'] loop
    assert (select relrowsecurity from pg_class where oid = ('public.' || v_table)::regclass), 'RLS enabled';
    foreach v_role in array array['anon', 'authenticated'] loop
      assert not has_table_privilege(v_role, 'public.' || v_table, 'SELECT'), 'no public read';
      assert not has_table_privilege(v_role, 'public.' || v_table, 'INSERT'), 'no public insert';
      assert not has_table_privilege(v_role, 'public.' || v_table, 'UPDATE'), 'no public update';
      assert not has_table_privilege(v_role, 'public.' || v_table, 'DELETE'), 'no public delete';
    end loop;
    assert has_table_privilege('service_role', 'public.' || v_table, 'SELECT,INSERT,UPDATE,DELETE'), 'server access retained';
  end loop;
  assert not has_function_privilege('anon', 'public.claim_free_course_return_email(uuid,text,uuid)', 'EXECUTE'), 'no anonymous RPC';
  assert not has_function_privilege('authenticated', 'public.claim_free_course_return_email(uuid,text,uuid)', 'EXECUTE'), 'no signed-in RPC';
  assert has_function_privilege('service_role', 'public.claim_free_course_return_email(uuid,text,uuid)', 'EXECUTE'), 'server RPC allowed';

  -- Budget history survives privacy deletion of an individual lead and cascade.
  delete from public.free_tool_leads where id = '11111111-1111-4111-8111-111111111111';
  assert (select total_reserved = v_before from public.free_course_email_config), 'deleting contact must not refund reserved budget';
  assert (select count(*) = 2 from public.free_tool_leads where tool in ('service-cost', 'first-service-blueprint')), 'both original tools remain accepted';
end;
$$;

rollback;
