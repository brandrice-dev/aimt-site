import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Reuses the existing CI PGlite installation. No hosted database, network,
// delivery credentials or real contact data. PGlite is single-connection;
// the singleton FOR UPDATE serialization is independently reviewed in SQL.
const modulePath = process.env.PGLITE_MODULE;
test('free-course PostgreSQL: caps, resend, unresolved outcomes, grants and private permissions', { skip: !modulePath }, async () => {
  const { PGlite } = await import(modulePath);
  const db = new PGlite();
  try {
    await db.exec('create role anon; create role authenticated; create role service_role bypassrls;');
    for (const path of [
      '../supabase/migrations/20261110202630_free_tool_leads.sql',
      '../supabase/migrations/20261209135507_add_free_course_access.sql',
      './free-course-email-reservations.sql',
    ]) await db.exec(readFileSync(new URL(path, import.meta.url), 'utf8'));
    const rows = (await db.query(`select
      (select count(*)::int from public.free_tool_leads) as leads,
      (select count(*)::int from public.free_course_access_grants) as grants,
      (select count(*)::int from public.free_course_email_sends) as sends,
      enabled, max_daily_emails, max_total_emails::int, daily_reserved, total_reserved::int
      from public.free_course_email_config`)).rows;
    assert.deepEqual(rows, [{ leads: 0, grants: 0, sends: 0, enabled: false,
      max_daily_emails: 0, max_total_emails: 0, daily_reserved: 0, total_reserved: 0 }],
    'SQL fixture rollback must restore the original default-off configuration');
  } finally {
    await db.close();
  }
});
