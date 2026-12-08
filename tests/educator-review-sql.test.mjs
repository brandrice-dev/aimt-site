// Real PostgreSQL semantics in an isolated in-memory PGlite database.
// Optional verifier dependency lives OUTSIDE this zero-dependency repo.
// Run with AIMT_PGLITE_MODULE=/absolute/path/to/pglite/dist/index.js.
// Uses synthetic identities and notes only; never contacts Supabase.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const modulePath = process.env.AIMT_PGLITE_MODULE;
const OWNER = '11111111-1111-4111-8111-111111111111';
const ADMIN = '22222222-2222-4222-8222-222222222222';
const SUPPORT = '33333333-3333-4333-8333-333333333333';
const STUDENT = '44444444-4444-4444-8444-444444444444';
const OTHER = '55555555-5555-4555-8555-555555555555';
const ATTEMPT = '66666666-6666-4666-8666-666666666663';
const REQUEST = '77777777-7777-4777-8777-777777777773';
const review = (extra = {}) => ({ schemaVersion: 'aimt-educator-review-v1', sessionCompleted: true, sessionAt: '2026-01-01T12:00:00.000Z', independentDemonstration: 'Synthetic independent demonstration.', gaps: '', teaching: 'Synthetic teaching record.', reviewPlan: 'Synthetic practice completed.', decision: 'ready_for_attempt4', ...extra });
const reference = (extra = {}) => ({ course_slug: 'headspa-mastery', assessment_version: 'test-assessment', standard_version: 'test-standard', bank_version: 'test-bank', item_id: 'TEST-CASE', part_id: 'TEST-PART', reference_version: 'test-reference-v1', example_answer: 'Synthetic educator example; no real exam content.', source_ref: 'tests/synthetic-authority', ...extra });

test('private educator SQL transactions and role boundaries', { skip: modulePath ? false : 'Set AIMT_PGLITE_MODULE to run isolated PostgreSQL verification.' }, async t => {
  const { PGlite } = await import(pathToFileURL(modulePath).href);
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth;
    create table auth.users(id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    grant usage on schema public, auth to anon,authenticated,service_role;
  `);
  for (const path of ['20260826_create_certification_assessment.sql', '20260905_create_admin_mvp.sql']) {
    await db.exec(await readFile(new URL('../supabase/migrations/' + path, import.meta.url), 'utf8'));
  }
  await db.exec('grant all on all tables in schema public to service_role; grant select on public.certification_educator_requests to authenticated;');
  await db.exec(await readFile(new URL('../supabase/migrations/20261208160143_educator_review_workspace.sql', import.meta.url), 'utf8'));
  await db.exec(await readFile(new URL('../supabase/migrations/20261208205035_certification_result_correction.sql', import.meta.url), 'utf8'));

  async function seed() {
    await db.exec(`reset role;
      truncate public.admin_audit_log,public.certification_educator_reviews,public.certification_educator_references,
        public.certification_educator_requests,public.certification_attempts,public.certification_remediation_assignments,public.admin_users,auth.users cascade;
      insert into auth.users(id,email) values
        ('${OWNER}','owner@example.test'),('${ADMIN}','admin@example.test'),('${SUPPORT}','support@example.test'),('${STUDENT}','student@example.test'),('${OTHER}','other@example.test');
      insert into public.admin_users(user_id,role) values('${OWNER}','owner'),('${ADMIN}','admin'),('${SUPPORT}','support');
      insert into public.certification_attempts(id,user_id,course_slug,assessment_version,standard_version,bank_version,attempt_number,status,certification_decision,knowledge_score,applied_cases_score,interview_score,overall_score)
        values('${ATTEMPT}','${STUDENT}','headspa-mastery','test-assessment','test-standard','test-bank',3,'scored','not_yet_passed',0.9,0.6,0.9,0.81);
      insert into public.certification_educator_requests(id,user_id,course_slug,attempt_id) values('${REQUEST}','${STUDENT}','headspa-mastery','${ATTEMPT}');
      set role service_role;`);
  }
  async function save({ actor = OWNER, user = STUDENT, request = REQUEST, revision = 0, action = 'save_review', notes = review() } = {}) {
    return db.query('select public.admin_save_educator_review($1,$2,$3,$4,$5,$6,$7,$8::jsonb) result', [actor, 'educator@example.test', request, user, 'headspa-mastery', revision, action, notes === null ? null : JSON.stringify(notes)]);
  }
  async function importReferences(entries, actor = OWNER) {
    return db.query('select public.admin_import_educator_references($1,$2,$3::jsonb) result', [actor, 'educator@example.test', JSON.stringify(entries)]);
  }

  await t.test('student can see own request but not internal notes, references, or RPCs', async () => {
    await seed(); await save(); await importReferences([reference()]);
    await db.exec(`reset role; set role authenticated; set request.jwt.claim.sub = '${STUDENT}';`);
    assert.equal((await db.query('select id from public.certification_educator_requests')).rows.length, 1);
    await assert.rejects(db.query('select * from public.certification_educator_reviews'), /permission denied/);
    await assert.rejects(db.query('select * from public.certification_educator_references'), /permission denied/);
    await assert.rejects(save(), /permission denied/);
    await assert.rejects(importReferences([reference()]), /permission denied/);
    await db.exec('reset role; set role anon;');
    await assert.rejects(db.query('select * from public.certification_educator_reviews'), /permission denied/);
    await assert.rejects(importReferences([reference()]), /permission denied/);
  });

  await t.test('support, inactive actor and mismatched request identity cannot mutate', async () => {
    await seed();
    await assert.rejects(save({ actor: SUPPORT }), error => error.code === 'PT403');
    await assert.rejects(save({ user: OTHER }), error => error.code === 'PT404');
    await db.query('update public.admin_users set active=false where user_id=$1', [OWNER]);
    await assert.rejects(save(), error => error.code === 'PT403');
    assert.equal((await db.query('select * from public.certification_educator_reviews')).rows.length, 0);
  });

  await t.test('saving complete readiness notes does not authorize or change scores', async () => {
    await seed(); const before = (await db.query('select * from public.certification_attempts')).rows;
    const result = await save(); assert.equal(result.rows[0].result.revision, 1);
    const request = (await db.query('select * from public.certification_educator_requests')).rows[0];
    assert.equal(request.attempt4_authorized, false); assert.equal(request.educator_notes, null);
    assert.deepEqual((await db.query('select * from public.certification_attempts')).rows, before);
    const audit = (await db.query('select * from public.admin_audit_log')).rows;
    assert.equal(audit.length, 1); assert.equal(audit[0].action, 'save_educator_review');
    assert.ok(!JSON.stringify(audit).includes('Synthetic independent demonstration'));
  });

  await t.test('stale saves cannot overwrite and explicit authorization uses the saved revision', async () => {
    await seed(); await save();
    await assert.rejects(save({ notes: review({ teaching: 'Stale change' }) }), error => error.code === 'PT409');
    assert.equal((await db.query('select review from public.certification_educator_reviews')).rows[0].review.teaching, 'Synthetic teaching record.');
    await save({ revision: 1, action: 'authorize_attempt4', notes: null });
    const request = (await db.query('select * from public.certification_educator_requests')).rows[0];
    assert.equal(request.attempt4_authorized, true); assert.equal(request.authorized_by, OWNER);
    assert.equal((await db.query('select revision from public.certification_educator_reviews')).rows[0].revision, 2);
    await assert.rejects(save({ revision: 2 }), error => error.code === 'PT409');
  });

  await t.test('two same-revision authorization requests commit exactly once', async () => {
    await seed(); await save();
    const results = await Promise.allSettled([save({ revision: 1, action: 'authorize_attempt4', notes: null }), save({ revision: 1, action: 'authorize_attempt4', notes: null })]);
    assert.equal(results.filter(row => row.status === 'fulfilled').length, 1);
    assert.equal((await db.query("select * from public.admin_audit_log where action='authorize_certification_attempt4'")).rows.length, 1);
  });

  await t.test('no completed session, no readiness decision, or future date cannot authorize', async () => {
    await seed();
    await save({ notes: review({ sessionCompleted: false, sessionAt: null, decision: 'review_in_progress' }) });
    await assert.rejects(save({ revision: 1, action: 'authorize_attempt4', notes: null }), error => error.code === 'PT409');
    await assert.rejects(save({ revision: 1, notes: review({ sessionAt: '2999-01-01T00:00:00Z' }) }), error => error.code === 'PT400');
    await assert.rejects(save({ revision: 1, notes: review({ independentDemonstration: '' }) }), error => error.code === 'PT400');
    assert.equal((await db.query('select attempt4_authorized from public.certification_educator_requests')).rows[0].attempt4_authorized, false);
  });

  await t.test('a later attempt or already passing record blocks authorization', async () => {
    await seed(); await save();
    await db.query("insert into public.certification_attempts(user_id,course_slug,assessment_version,standard_version,bank_version,attempt_number) values($1,'headspa-mastery','test-assessment','test-standard','test-bank',4)", [STUDENT]);
    await assert.rejects(save({ revision: 1, action: 'authorize_attempt4', notes: null }), error => error.code === 'PT409');
    await seed(); await save();
    await db.query("update public.certification_attempts set certification_decision='pass' where id=$1", [ATTEMPT]);
    await assert.rejects(save({ revision: 1, action: 'authorize_attempt4', notes: null }), error => error.code === 'PT409');
  });

  await t.test('critical-domain review must be completed; ordinary review is never auto-completed', async () => {
    await seed(); await save();
    await db.query('update public.certification_attempts set critical_domain_results=$1::jsonb where id=$2', [JSON.stringify([{ domainId: 'D4', cleared: false }]), ATTEMPT]);
    await assert.rejects(save({ revision: 1, action: 'authorize_attempt4', notes: null }), error => error.code === 'PT409');
    await db.query("insert into public.certification_remediation_assignments(user_id,course_slug,attempt_id,critical_domain,completed) values($1,'headspa-mastery',$2,'D4',true),($1,'headspa-mastery',$2,null,false)", [STUDENT, ATTEMPT]);
    await save({ revision: 1, action: 'authorize_attempt4', notes: null });
    assert.equal((await db.query('select completed from public.certification_remediation_assignments where critical_domain is null')).rows[0].completed, false);
  });

  await t.test('audit insertion failure rolls back notes and authorization', async () => {
    await seed();
    await db.exec('reset role; revoke insert on public.admin_audit_log from service_role; set role service_role;');
    await assert.rejects(save(), /permission denied/);
    assert.equal((await db.query('select * from public.certification_educator_reviews')).rows.length, 0);
    await db.exec('reset role; grant insert on public.admin_audit_log to service_role; set role service_role;');
    await save();
    await db.exec('reset role; revoke insert on public.admin_audit_log from service_role; set role service_role;');
    await assert.rejects(save({ revision: 1, action: 'authorize_attempt4', notes: null }), /permission denied/);
    assert.equal((await db.query('select attempt4_authorized from public.certification_educator_requests')).rows[0].attempt4_authorized, false);
    assert.equal((await db.query('select revision from public.certification_educator_reviews')).rows[0].revision, 1);
    await db.exec('reset role; grant insert on public.admin_audit_log to service_role;');
  });

  await t.test('reference import is immutable, bounded and atomic, with metadata-only audit', async () => {
    await seed();
    assert.equal((await importReferences([reference()])).rows[0].result.inserted, 1);
    assert.equal((await importReferences([reference()])).rows[0].result.unchanged, 1);
    await assert.rejects(importReferences([reference({ example_answer: 'Changed same-version reference.' })]), error => error.code === 'PT409');
    await assert.rejects(importReferences([reference({ item_id: 'ANOTHER' }), reference({ example_answer: 'Conflicting reference.' })]), error => error.code === 'PT409');
    assert.equal((await db.query('select * from public.certification_educator_references')).rows.length, 1);
    await assert.rejects(importReferences(Array.from({ length: 21 }, (_, i) => reference({ item_id: 'TEST-' + i }))), error => error.code === 'PT400');
    await assert.rejects(importReferences([reference()], SUPPORT), error => error.code === 'PT403');
    await assert.rejects(db.query("update public.certification_educator_references set example_answer='changed'"), /permission denied/);
    assert.ok(!JSON.stringify((await db.query('select details from public.admin_audit_log')).rows).includes('Synthetic educator example'));
  });
});
