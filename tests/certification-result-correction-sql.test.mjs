// PostgreSQL transaction/privilege verification using isolated synthetic data.
// The application computes the fixed policy; these tests challenge the SQL
// boundary independently. No provider, Supabase connection or real learner.
// AIMT_PGLITE_MODULE=/absolute/path/pglite/dist/index.js node --test <this file>
// PGlite serializes calls; the retry tests do not claim multi-session timing.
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
const DUPLICATE_REQUEST = '77777777-7777-4777-8777-777777777774';
const POLICY = 'headspa-v1-partial-credit-review-v1';
const FINGERPRINT = 'sha256:' + 'a'.repeat(64);
const REASON = 'Synthetic approved partial-credit correction after a completed check-in.';
const CASES = ['CASE-01', 'CASE-04', 'CASE-08', 'CASE-11'];
const domains = () => ['D1','D2','D3','D4'].map(domainId => ({ domainId, cleared: true, failureType: null, evidenceCount: 3, triggeringEvidence: [] }));
const review = (extra = {}) => ({ schemaVersion: 'aimt-educator-review-v1', sessionCompleted: true,
  sessionAt: '2026-01-01T12:00:00.000Z', independentDemonstration: 'Synthetic independent demonstration.',
  gaps: '', teaching: 'Synthetic teaching record.', reviewPlan: 'Synthetic review completed.', decision: 'ready_for_result_correction', ...extra });
const weighted = (knowledge, applied, interview) => knowledge * 0.5 + applied * 0.3 + interview * 0.2;

test('reviewed result SQL preserves evidence and enforces atomic approval', { skip: modulePath ? false : 'Set AIMT_PGLITE_MODULE for isolated PostgreSQL verification.' }, async t => {
  const { PGlite } = await import(pathToFileURL(modulePath).href);
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth;
    create table auth.users(id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    grant usage on schema public,auth to anon,authenticated,service_role;
  `);
  for (const path of ['20260826_create_certification_assessment.sql','20260905_create_admin_mvp.sql']) {
    await db.exec(await readFile(new URL('../supabase/migrations/' + path, import.meta.url), 'utf8'));
  }
  await db.exec('grant all on all tables in schema public to service_role; grant select on public.certification_attempts,public.certification_educator_requests to authenticated;');
  for (const path of ['20261208160143_educator_review_workspace.sql','20261208205035_certification_result_correction.sql']) {
    await db.exec(await readFile(new URL('../supabase/migrations/' + path, import.meta.url), 'utf8'));
  }

  async function source() {
    return (await db.query('select to_jsonb(a) value from public.certification_attempts a where id=$1', [ATTEMPT])).rows[0].value;
  }
  async function save({ actor = OWNER, request = REQUEST, revision = 0, notes = review(), action = 'save_review' } = {}) {
    return db.query('select public.admin_save_educator_review($1,$2,$3,$4,$5,$6,$7,$8::jsonb) result',
      [actor,'educator@example.test',request,STUDENT,'headspa-mastery',revision,action,notes === null ? null : JSON.stringify(notes)]);
  }
  async function seed({ knowledge = 0.9, interview = 0.9, notes = review() } = {}) {
    await db.exec(`reset role;
      truncate public.admin_audit_log,public.certification_result_corrections,public.certification_educator_reviews,
        public.certification_educator_references,public.certification_educator_requests,public.certification_attempts,
        public.certification_remediation_assignments,public.admin_users,auth.users cascade;
      insert into auth.users(id,email) values
        ('${OWNER}','owner@example.test'),('${ADMIN}','admin@example.test'),('${SUPPORT}','support@example.test'),
        ('${STUDENT}','student@example.test'),('${OTHER}','other@example.test');
      insert into public.admin_users(user_id,role) values('${OWNER}','owner'),('${ADMIN}','admin'),('${SUPPORT}','support');`);
    const caseState = Object.fromEntries(CASES.map(id => [id, { submitted: true, score: 0.6,
      responses: { synthetic: 'Unchanged synthetic learner response.' }, evidencePoints: [] }]));
    await db.query(`insert into public.certification_attempts(id,user_id,course_slug,assessment_version,standard_version,bank_version,
      attempt_number,status,certification_decision,knowledge_score,applied_cases_score,interview_score,overall_score,
      part2_selected_ids,part2_case_state,critical_domain_results,decision_at)
      values($1,$2,'headspa-mastery','headspa-fe-assessment-v1','aimt-certification-standard-v1','headspa-fe-bank-v1-2026-08-26',
      3,'scored','not_yet_passed',$3,0.6,$4,$5,$6::jsonb,$7::jsonb,$8::jsonb,'2026-01-01T10:00:00Z')`,
    [ATTEMPT,STUDENT,knowledge,interview,weighted(knowledge,0.6,interview),JSON.stringify(CASES),JSON.stringify(caseState),JSON.stringify(domains())]);
    await db.query('insert into public.certification_educator_requests(id,user_id,course_slug,attempt_id) values($1,$2,$3,$4)', [REQUEST,STUDENT,'headspa-mastery',ATTEMPT]);
    await db.exec('set role service_role;');
    if (notes) await save({ notes });
    return source();
  }
  function correction(original, applied = 0.8) {
    const knowledge = original.knowledge_score;
    const interview = original.interview_score;
    return { policy: POLICY,
      originalScores: { knowledge, applied: original.applied_cases_score, interview, overall: original.overall_score },
      correctedScores: { knowledge, applied, interview, overall: weighted(knowledge,applied,interview) },
      cases: original.part2_selected_ids.map(id => ({ id, originalScore: original.part2_case_state[id].score, correctedScore: applied, writtenScorePreserved: true })),
      criticalDomains: structuredClone(original.critical_domain_results),
      gates: { knowledge: true, appliedCases: true, interview: true, overall: true, criticalDomains: true } };
  }
  async function approve({ actor = OWNER, user = STUDENT, request = REQUEST, course = 'headspa-mastery', revision = 1,
    original, result, reason = REASON, fingerprint = FINGERPRINT } = {}) {
    const expected = original ?? await source();
    return db.query('select public.admin_approve_reviewed_result($1,$2,$3,$4,$5,$6,$7::jsonb,$8::jsonb,$9,$10) result',
      [actor,'educator@example.test',request,user,course,revision,JSON.stringify(expected),JSON.stringify(result ?? correction(expected)),reason,fingerprint]);
  }
  async function unchanged(before) {
    assert.deepEqual(await source(), before);
    assert.equal((await db.query('select * from public.certification_result_corrections')).rows.length, 0);
    assert.equal((await db.query("select * from public.admin_audit_log where action='approve_reviewed_certification_result'")).rows.length, 0);
  }
  const rejected = (promise, code = 'PT400') => assert.rejects(promise, error => error.code === code);

  await t.test('completed correction notes alone never change scores or authorize attempt four', async () => {
    await seed({ notes: null }); const before = await source();
    await save();
    await unchanged(before);
    const request = (await db.query('select * from public.certification_educator_requests')).rows[0];
    assert.equal(request.status, 'completed'); assert.equal(request.attempt4_authorized, false);
    assert.equal(request.educator_notes, null);
    await rejected(save({ revision: 1, notes: null, action: 'authorize_attempt4' }), 'PT409');
  });

  await t.test('approval preserves full original record and private check-in while changing only current result fields', async () => {
    const before = await seed();
    const approved = (await approve({ original: before })).rows[0].result;
    assert.deepEqual({ ...approved, correctionId: 'id' }, { correctionId: 'id', alreadyApproved: false, revision: 2, approved: true });
    const after = await source();
    assert.equal(after.certification_decision, 'pass'); assert.equal(after.applied_cases_score, 0.8);
    assert.ok(Math.abs(after.overall_score - 0.87) < 1e-12);
    assert.equal(after.result_correction_id, approved.correctionId); assert.equal(after.result_correction_policy, POLICY);
    assert.ok(after.result_corrected_at); assert.notEqual(after.decision_at, before.decision_at);
    const changed = new Set(['applied_cases_score','overall_score','certification_decision','decision_at','updated_at',
      'result_correction_id','result_correction_policy','result_corrected_at']);
    for (const key of Object.keys(before)) if (!changed.has(key)) assert.deepEqual(after[key], before[key], key);
    const ledger = (await db.query('select * from public.certification_result_corrections')).rows[0];
    assert.deepEqual(ledger.original_attempt, before); assert.deepEqual(ledger.corrected_result, correction(before));
    assert.deepEqual(ledger.review_snapshot.review, review()); assert.equal(ledger.review_snapshot.revision, 1);
    assert.equal(ledger.review_snapshot.updated_by, OWNER); assert.ok(ledger.review_snapshot.updated_at);
    assert.equal(ledger.review_snapshot.request_id, REQUEST); assert.equal(ledger.review_revision, 1);
    assert.equal(ledger.reason, REASON); assert.equal(ledger.approved_by, OWNER); assert.equal(ledger.preview_fingerprint, FINGERPRINT);
    assert.equal((await db.query('select revision from public.certification_educator_reviews')).rows[0].revision, 2);
    const request = (await db.query('select * from public.certification_educator_requests')).rows[0];
    assert.equal(request.status, 'completed'); assert.equal(request.attempt4_authorized, false); assert.equal(request.authorized_by, null);
    const audit = (await db.query("select * from public.admin_audit_log where action='approve_reviewed_certification_result'")).rows;
    assert.equal(audit.length, 1); assert.equal(audit[0].details.correctionId, approved.correctionId);
    for (const privateText of [REASON, review().independentDemonstration, 'Unchanged synthetic learner response.']) {
      assert.ok(!JSON.stringify(audit).includes(privateText)); assert.ok(!JSON.stringify(request).includes(privateText));
    }
    await rejected(save({ revision: 2 }), 'PT409');
    await rejected(save({ revision: 2, notes: null, action: 'authorize_attempt4' }), 'PT409');
  });

  await t.test('student and anon cannot read private corrections or execute approval; service cannot rewrite history', async () => {
    const before = await seed(); await approve({ original: before });
    await assert.rejects(db.query("update public.certification_result_corrections set reason='Changed'"), /permission denied/);
    await assert.rejects(db.query('delete from public.certification_result_corrections'), /permission denied/);
    await db.exec(`reset role; set role authenticated; set request.jwt.claim.sub = '${STUDENT}';`);
    assert.equal((await db.query('select certification_decision from public.certification_attempts')).rows[0].certification_decision, 'pass');
    await assert.rejects(db.query('select * from public.certification_result_corrections'), /permission denied/);
    await assert.rejects(approve({ original: before }), /permission denied/);
    await db.exec(`set request.jwt.claim.sub = '${OTHER}';`);
    assert.equal((await db.query('select * from public.certification_attempts')).rows.length, 0);
    await db.exec('reset role; set role anon;');
    await assert.rejects(db.query('select * from public.certification_result_corrections'), /permission denied/);
    await assert.rejects(approve({ original: before }), /permission denied/);
    await db.exec('reset role;');
    assert.equal((await db.query("select relrowsecurity from pg_class where oid='public.certification_result_corrections'::regclass")).rows[0].relrowsecurity, true);
    assert.equal((await db.query("select * from pg_policies where tablename='certification_result_corrections'")).rows.length, 0);
  });

  await t.test('role and exact request identity are rechecked in SQL', async () => {
    const before = await seed();
    await rejected(approve({ actor: SUPPORT }), 'PT403'); await rejected(approve({ actor: STUDENT }), 'PT403');
    await rejected(approve({ user: OTHER }), 'PT404'); await rejected(approve({ request: OTHER }), 'PT404');
    await rejected(approve({ course: 'other-course' }));
    await db.query('update public.admin_users set active=false where user_id=$1', [OWNER]);
    await rejected(approve(), 'PT403'); await unchanged(before);
    assert.equal((await approve({ actor: ADMIN })).rows[0].result.approved, true);
  });

  await t.test('incomplete sessions, unready decisions and missing saved evidence cannot approve', async () => {
    const variations = [
      { sessionCompleted: false }, { sessionAt: null }, { sessionAt: '2999-01-01T00:00:00Z' },
      { sessionAt: 'not-a-date' }, { sessionAt: 'infinity' }, { sessionCompleted: 'true' },
      { decision: 'review_in_progress' }, { decision: 'ready_for_attempt4' },
      { independentDemonstration: ' ' }, { teaching: '' }, { reviewPlan: '' },
    ];
    for (const variation of variations) {
      const before = await seed();
      await db.query('update public.certification_educator_reviews set review=$1::jsonb', [JSON.stringify(review(variation))]);
      await rejected(approve({ original: before }), 'PT409'); await unchanged(before);
    }
    const before = await seed({ notes: null });
    await rejected(approve({ original: before }), 'PT409'); await unchanged(before);
  });

  await t.test('new saved decision uses the existing readiness validation', async () => {
    const before = await seed({ notes: null });
    for (const variation of [{ sessionCompleted: false },{ independentDemonstration: '' },{ teaching: '' },{ reviewPlan: '' },{ sessionAt: '2999-01-01T00:00:00Z' }]) {
      await rejected(save({ notes: review(variation) }));
    }
    await unchanged(before);
  });

  await t.test('stale notes and changed full source fail closed, including missing safe provenance fields', async () => {
    const before = await seed();
    await rejected(approve({ revision: 0 })); await rejected(approve({ revision: 2 }), 'PT409');
    const incomplete = structuredClone(before); delete incomplete.result_correction_id;
    await rejected(approve({ original: incomplete }), 'PT409');
    await save({ revision: 1, notes: review({ teaching: 'Updated saved teaching.' }) });
    await rejected(approve({ original: before }), 'PT409');
    await db.query('update public.certification_attempts set part1_responses=$1::jsonb where id=$2', [JSON.stringify({ synthetic: 1 }),ATTEMPT]);
    const changed = await source();
    await rejected(approve({ original: before, revision: 2 }), 'PT409'); await unchanged(changed);
  });

  await t.test('authorized retake, later attempt, existing pass and unsupported versions block correction', async () => {
    let before = await seed({ notes: review({ decision: 'ready_for_attempt4' }) });
    await save({ revision: 1, notes: null, action: 'authorize_attempt4' });
    await rejected(approve({ original: before, revision: 2 }), 'PT409'); await unchanged(before);
    for (const patch of [
      { assessment_version: 'headspa-fe-assessment-v2' }, { bank_version: 'unknown' }, { standard_version: 'unknown' },
      { status: 'part3_locked' }, { certification_decision: 'pass' }, { attempt_number: 2 },
      { result_correction_policy: POLICY },
    ]) {
      await seed();
      for (const [field,value] of Object.entries(patch)) await db.query(`update public.certification_attempts set ${field}=$1 where id=$2`, [value,ATTEMPT]);
      before = await source(); await rejected(approve({ original: before }), 'PT409'); await unchanged(before);
    }
    before = await seed();
    await db.query("insert into public.certification_attempts(user_id,course_slug,assessment_version,standard_version,bank_version,attempt_number) values($1,'headspa-mastery','headspa-fe-assessment-v2','aimt-certification-standard-v1','headspa-fe-bank-v2-2026-12-08',4)", [STUDENT]);
    await rejected(approve({ original: before }), 'PT409'); await unchanged(before);
  });

  await t.test('duplicate request authorization and result correction exclude each other for the whole attempt', async () => {
    async function duplicateReadyRequest() {
      await db.query('insert into public.certification_educator_requests(id,user_id,course_slug,attempt_id) values($1,$2,$3,$4)',
        [DUPLICATE_REQUEST,STUDENT,'headspa-mastery',ATTEMPT]);
      await save({ request: DUPLICATE_REQUEST, notes: review({ decision: 'ready_for_attempt4' }) });
    }
    let before = await seed(); await duplicateReadyRequest();
    await save({ request: DUPLICATE_REQUEST, revision: 1, notes: null, action: 'authorize_attempt4' });
    await rejected(approve({ original: before }), 'PT409'); await unchanged(before);
    assert.equal((await db.query('select attempt4_authorized from public.certification_educator_requests where id=$1', [DUPLICATE_REQUEST])).rows[0].attempt4_authorized, true);

    before = await seed(); await duplicateReadyRequest();
    const result = correction(before); await approve({ original: before,result });
    const approved = await source();
    await rejected(save({ request: DUPLICATE_REQUEST, revision: 1, notes: null, action: 'authorize_attempt4' }), 'PT409');
    assert.deepEqual(await source(), approved);
    assert.equal((await db.query('select attempt4_authorized from public.certification_educator_requests where id=$1', [DUPLICATE_REQUEST])).rows[0].attempt4_authorized, false);

    // Out-of-band drift cannot be reported as a successful idempotent retry.
    await db.query('update public.certification_educator_requests set attempt4_authorized=true where id=$1', [DUPLICATE_REQUEST]);
    await rejected(approve({ original: before,result }), 'PT409');
    assert.deepEqual(await source(), approved);
    assert.equal((await db.query('select * from public.certification_result_corrections')).rows.length, 1);
    assert.equal((await db.query("select * from public.admin_audit_log where action='approve_reviewed_certification_result'")).rows.length, 1);
  });

  await t.test('invalid policy, reason, fingerprint and unexpected fields cannot become grade overrides', async () => {
    const before = await seed();
    for (const options of [{ reason: '' },{ reason: ' ' },{ reason: 'x'.repeat(4001) },{ fingerprint: '' },{ fingerprint: 'sha256:' + 'G'.repeat(64) }]) {
      await rejected(approve({ original: before, ...options }));
    }
    for (const mutate of [r => { r.policy='other'; },r => { r.arbitraryPass=true; },r => { r.correctedScores.extra=1; },r => { r.gates.extra=true; }]) {
      const result = correction(before); mutate(result); await rejected(approve({ original: before,result }));
    }
    await unchanged(before);
  });

  await t.test('original and unchanged component scores, ranges and weighted totals are enforced', async () => {
    const before = await seed();
    const mutations = [
      r => { r.originalScores.knowledge=0.91; }, r => { r.correctedScores.knowledge=1; },
      r => { r.correctedScores.interview=1; }, r => { r.correctedScores.applied=0.6; },
      r => { r.correctedScores.applied='0.8'; }, r => { r.correctedScores.applied=1.01; },
      r => { r.originalScores.applied=-0.01; }, r => { r.correctedScores.overall=0.99; },
      r => { delete r.correctedScores.knowledge; }, r => { r.correctedScores.interview=null; },
    ];
    for (const mutate of mutations) {
      const result = correction(before); mutate(result); await rejected(approve({ original: before,result }));
    }
    await unchanged(before);
    await db.query('update public.certification_attempts set overall_score=0.99 where id=$1', [ATTEMPT]);
    const changed = await source(); await rejected(approve({ original: changed })); await unchanged(changed);
  });

  await t.test('each numeric gate is independent and cannot be compensated by other sections', async () => {
    const fixtures = [
      { knowledge: 0.749, interview: 1, applied: 1 },
      { knowledge: 1, interview: 0.799, applied: 1 },
      { knowledge: 1, interview: 1, applied: 0.749 },
      { knowledge: 0.75, interview: 0.8, applied: 0.88 },
    ];
    for (const f of fixtures) {
      const before = await seed(f); await rejected(approve({ original: before,result: correction(before,f.applied) }));
      await unchanged(before);
    }
  });

  await t.test('arithmetic tolerance never rounds an unmet gate into a pass; exact boundary is accepted', async () => {
    let before = await seed({ knowledge: 1, interview: 1 });
    let result = correction(before,0.75);
    result.cases.forEach(c => { c.correctedScore=0.7499999999; });
    await rejected(approve({ original: before,result })); await unchanged(before);
    before = await seed({ knowledge: 0.8, interview: 0.8 });
    result = correction(before,0.7999999999); result.correctedScores.overall=0.8;
    await rejected(approve({ original: before,result })); await unchanged(before);
    assert.equal((await approve({ original: before,result:correction(before,0.8) })).rows[0].result.approved, true);
    // The decimal representations sum to 3.1999999999999999; the actual
    // ordered JS scorer computes 3.2. SQL must use the same IEEE-754 gate,
    // without inventing threshold tolerance or rejecting this exact pass.
    before = await seed({ knowledge: 0.8, interview: 0.8 });
    const exactScores = [0.6,0.7222222222222222,0.8888888888888888,0.9888888888888889];
    assert.equal(exactScores.reduce((sum,value) => sum+value,0)/4,0.8);
    result = correction(before,0.8);
    result.cases.forEach((c,index) => { c.correctedScore=exactScores[index]; });
    assert.equal((await approve({ original: before,result })).rows[0].result.approved, true);
  });

  await t.test('four unique clear original domains are required; corrected domains cannot erase history', async () => {
    const badDomains = [[], domains().slice(0,3), [...domains(),domains()[0]],
      domains().map(d => d.domainId === 'D4' ? { ...d,cleared:false } : d),
      domains().map(d => d.domainId === 'D4' ? { ...d,cleared:'true' } : d),
      domains().map(d => d.domainId === 'D4' ? { ...d,failureType:'explicit_unsafe_reasoning' } : d),
      domains().map(d => d.domainId === 'D4' ? { ...d,evidenceCount:0 } : d),
      domains().map(d => d.domainId === 'D4' ? { ...d,evidenceCount:0.5 } : d),
      domains().map(d => d.domainId === 'D4' ? { ...d,triggeringEvidence:[{ explicitUnsafe:true }] } : d),
      domains().map(d => d.domainId === 'D4' ? { ...d,domainId:'D5' } : d),
      domains().map(d => d.domainId === 'D4' ? { ...d,domainId:'D1' } : d)];
    for (const value of badDomains) {
      await seed(); await db.query('update public.certification_attempts set critical_domain_results=$1::jsonb where id=$2', [JSON.stringify(value),ATTEMPT]);
      const before = await source(); await rejected(approve({ original: before })); await unchanged(before);
    }
    const before = await seed(); const result = correction(before); result.criticalDomains[0].evidenceCount=10;
    await rejected(approve({ original: before,result })); await unchanged(before);
  });

  await t.test('new V2 explicit unsafe CASE-08 choice blocks approval despite all supplied gates true', async () => {
    await seed();
    await db.query("update public.certification_attempts set part2_case_state=jsonb_set(part2_case_state,'{CASE-08,responses}',$1::jsonb) where id=$2",
      [JSON.stringify({ 'CASE-08-pA': { item3: 'Acceptable variation' } }),ATTEMPT]);
    const before = await source(); await rejected(approve({ original: before })); await unchanged(before);
  });

  await t.test('case identity, original scores, means, submitted state and written preservation are required', async () => {
    const before = await seed();
    const mutations = [
      r => { r.cases.pop(); }, r => { r.cases[0].id='CASE-02'; },
      r => { r.cases[0].id=r.cases[1].id; }, r => { r.cases[0].originalScore=0.5; },
      r => { r.cases[0].correctedScore=0.7; }, r => { r.cases[0].correctedScore=-0.1; },
      r => { r.cases[0].writtenScorePreserved=false; }, r => { r.cases[0].writtenScorePreserved='true'; },
      r => { r.cases[0].extra='new rubric'; }, r => { r.cases[0]=null; },
      r => { r.cases.reverse(); },
    ];
    for (const mutate of mutations) {
      const result = correction(before); mutate(result); await rejected(approve({ original: before,result }));
    }
    await unchanged(before);
    await db.query("update public.certification_attempts set part2_case_state=jsonb_set(part2_case_state,'{CASE-01,submitted}','false'::jsonb) where id=$1", [ATTEMPT]);
    let changed = await source(); await rejected(approve({ original: changed })); await unchanged(changed);
    await seed(); await db.query('update public.certification_attempts set applied_cases_score=0.61,overall_score=$1 where id=$2', [weighted(.9,.61,.9),ATTEMPT]);
    changed = await source(); await rejected(approve({ original: changed })); await unchanged(changed);
  });

  await t.test('lost-response retries converge without a second audit or revision; changed requests reject', async () => {
    const before = await seed(); const result = correction(before);
    const replies = await Promise.all([approve({ original: before,result }),approve({ original: before,result })]);
    assert.deepEqual(replies.map(r => r.rows[0].result.alreadyApproved).sort(), [false,true]);
    assert.equal(replies[0].rows[0].result.correctionId,replies[1].rows[0].result.correctionId);
    assert.equal((await db.query('select * from public.certification_result_corrections')).rows.length, 1);
    assert.equal((await db.query('select revision from public.certification_educator_reviews')).rows[0].revision, 2);
    assert.equal((await db.query("select * from public.admin_audit_log where action='approve_reviewed_certification_result'")).rows.length, 1);
    for (const variation of [{ revision: 2 },{ fingerprint: 'sha256:' + 'b'.repeat(64) },{ reason: 'Different rationale.' },
      { original: { ...before,knowledge_score:0.8 } },{ result: { ...result,policy:'different' } }]) {
      await rejected(approve({ original: before,result,...variation }), 'PT409');
    }
  });

  await t.test('insertion/update/audit failures roll back the entire correction', async () => {
    const boundaries = [
      ['insert','certification_result_corrections'],['update','certification_attempts'],
      ['update','certification_educator_reviews'],['insert','admin_audit_log'],
    ];
    for (const [permission,table] of boundaries) {
      const before = await seed();
      await db.exec(`reset role; revoke ${permission} on public.${table} from service_role; set role service_role;`);
      await assert.rejects(approve({ original: before }), /permission denied/);
      await unchanged(before);
      assert.equal((await db.query('select revision from public.certification_educator_reviews')).rows[0].revision, 1);
      assert.equal((await db.query('select attempt4_authorized from public.certification_educator_requests')).rows[0].attempt4_authorized, false);
      await db.exec(`reset role; grant ${permission} on public.${table} to service_role; set role service_role;`);
    }
  });

  await t.test('an identical retry cannot claim success after canonical result or original evidence drifts', async () => {
    const patches = [
      "certification_decision='not_yet_passed'", 'result_correction_id=null', "result_correction_policy='different'",
      "result_corrected_at='2026-01-01T00:00:00Z'", "decision_at='2026-01-01T00:00:00Z'",
      'knowledge_score=0.8', 'applied_cases_score=0.81', 'interview_score=0.8', 'overall_score=0.9',
      "part1_responses='{}'::jsonb || jsonb_build_object('synthetic',1)",
      "part2_case_state=jsonb_set(part2_case_state,'{CASE-01,score}','0.5'::jsonb)",
    ];
    for (const patch of patches) {
      const before = await seed(); const result = correction(before);
      await approve({ original: before,result });
      await db.query(`update public.certification_attempts set ${patch} where id=$1`, [ATTEMPT]);
      const drifted = await source();
      await rejected(approve({ original: before,result }), 'PT409');
      assert.deepEqual(await source(), drifted);
      assert.equal((await db.query('select * from public.certification_result_corrections')).rows.length, 1);
      assert.equal((await db.query("select * from public.admin_audit_log where action='approve_reviewed_certification_result'")).rows.length, 1);
    }
  });

  await t.test('migration reapplication preserves approved records and security-invoker privileges', async () => {
    const before = await seed(); await approve({ original: before });
    const after = await source();
    const ledger = (await db.query('select to_jsonb(c) value from public.certification_result_corrections c')).rows[0].value;
    await db.exec('reset role;');
    await db.exec(await readFile(new URL('../supabase/migrations/20261208205035_certification_result_correction.sql', import.meta.url), 'utf8'));
    const signature = 'public.admin_approve_reviewed_result(uuid,text,uuid,uuid,text,bigint,jsonb,jsonb,text,text)';
    const functionInfo = (await db.query('select prosecdef,proconfig from pg_proc where oid=$1::regprocedure', [signature])).rows[0];
    assert.equal(functionInfo.prosecdef, false); assert.deepEqual(functionInfo.proconfig, ['search_path=""']);
    for (const role of ['anon','authenticated']) {
      assert.equal((await db.query('select has_function_privilege($1,$2,$3) value', [role,signature,'EXECUTE'])).rows[0].value, false);
    }
    assert.equal((await db.query('select has_function_privilege($1,$2,$3) value', ['service_role',signature,'EXECUTE'])).rows[0].value, true);
    await db.exec('set role service_role;');
    assert.deepEqual(await source(), after);
    assert.deepEqual((await db.query('select to_jsonb(c) value from public.certification_result_corrections c')).rows[0].value, ledger);
    await assert.rejects(db.query("update public.certification_result_corrections set reason='changed'"), /permission denied/);
  });
});
