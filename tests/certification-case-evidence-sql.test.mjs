// Actual PostgreSQL SQL/RLS/transaction tests in an ephemeral PGlite database.
// No production connection or app dependency. Set AIMT_PGLITE_MODULE to an
// independently installed @electric-sql/pglite/dist/index.js to run:
// AIMT_PGLITE_MODULE=/absolute/path/dist/index.js node --test tests/certification-case-evidence-sql.test.mjs
// PGlite serializes its connection; concurrent HTTP interleavings are covered
// separately by certification-module12-concurrency.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const modulePath = process.env.AIMT_PGLITE_MODULE;
const userId = '00000000-0000-4000-8000-000000000001';
const otherId = '00000000-0000-4000-8000-000000000002';
const attemptId = (n) => '10000000-0000-4000-8000-' + String(n).padStart(12, '0');
const token = (n) => `2026-12-08T12:00:${String(n).padStart(2, '0')}.000Z`;
const evidence = {
  case_version: 'synthetic-case-v1', evaluator_version: 'synthetic-evaluator-v1',
  rubric_fingerprint: 'sha256:' + 'a'.repeat(64), response_fingerprint: 'sha256:' + 'b'.repeat(64),
  part_results: [{ partId: 'pA', type: 'structured-short-response', correctnessScore: 0.7, explicitUnsafe: false, patternTag: null,
    criterionResults: [{ criterionId: 'c1', description: 'PRIVATE HUMAN RUBRIC', points: 1.4, maxPoints: 2,
      reason: 'PRIVATE EDUCATOR REASON', evidenceQuote: 'Synthetic response.' }], evaluatorVersion: 'synthetic-written-v1',
    unsafeEvidenceQuote: null, modelInfo: { modelName: 'synthetic-model' } }],
};

test('private case evidence RPCs enforce ownership, lock CAS, transactional persistence, and learner privacy', { skip: !modulePath }, async (t) => {
  const { PGlite } = await import(modulePath);
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(`
    create role anon nologin;
    create role authenticated nologin;
    create role service_role nologin bypassrls;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema public, auth to anon, authenticated, service_role;
    insert into auth.users(id) values ('${userId}'), ('${otherId}');
  `);
  await db.exec(await readFile(new URL('../supabase/migrations/20260826_create_certification_assessment.sql', import.meta.url), 'utf8'));
  // Supabase's existing default privileges; the new migration itself must
  // explicitly revoke them for the private evidence table.
  await db.exec('grant select, insert, update, delete on all tables in schema public to service_role; grant select on public.certification_attempts to authenticated; alter default privileges in schema public grant all on tables to service_role, anon, authenticated;');
  const migration = await readFile(new URL('../supabase/migrations/20261208160203_certification_case_evidence.sql', import.meta.url), 'utf8');
  await db.exec(migration);
  await db.exec(migration); // additive/re-runnable deployment receipt

  async function createAttempt(n, selected = ['CASE-A', 'CASE-B']) {
    await db.exec('reset role');
    await db.query(`insert into public.certification_attempts(id,user_id,course_slug,assessment_version,standard_version,bank_version,attempt_number,status,part2_selected_ids,part2_case_state)
      values ($1,$2,'headspa-mastery','assessment-original','standard-original','bank-original',$3,'part1_locked',$4::jsonb,$5::jsonb)`,
    [attemptId(n), userId, n, JSON.stringify(selected), JSON.stringify(Object.fromEntries(selected.map((id) => [id, { submitted: false, responses: {} }])))]);
    await db.exec('set role service_role');
  }
  async function rpc(name, values, types) {
    const { rows } = await db.query(`select public.${name}(${types.map((type, i) => `$${i + 1}::${type}`).join(',')}) as result`,
      values.map((v, i) => types[i] === 'jsonb' ? JSON.stringify(v) : v));
    return rows[0].result;
  }
  const claim = (n, caseId, previous, next, answers = { pA: 'Synthetic response.' }, owner = userId) => rpc('certification_claim_case_evaluation',
    [attemptId(n), owner, caseId, previous, next, answers], ['uuid', 'uuid', 'text', 'text', 'text', 'jsonb']);
  const release = (n, caseId, lock) => rpc('certification_release_case_evaluation',
    [attemptId(n), userId, caseId, lock], ['uuid', 'uuid', 'text', 'text']);
  const draft = (n, caseId, answers) => rpc('certification_save_case_draft',
    [attemptId(n), userId, caseId, answers], ['uuid', 'uuid', 'text', 'jsonb']);
  const finalize = (n, caseId, lock, score = 0.7, audit = evidence) => rpc('certification_finalize_case_evaluation',
    [attemptId(n), userId, caseId, lock, score, [], { modelName: 'synthetic-model' }, audit],
    ['uuid', 'uuid', 'text', 'text', 'numeric', 'jsonb', 'jsonb', 'jsonb']);
  async function row(n) { return (await db.query('select * from public.certification_attempts where id=$1', [attemptId(n)])).rows[0]; }
  async function audits(n) { return (await db.query('select * from public.certification_case_evaluations where attempt_id=$1 order by case_id', [attemptId(n)])).rows; }

  await t.test('service-only invoker routines and private table reject direct learner access', async () => {
    await createAttempt(1);
    assert.equal((await claim(1, 'CASE-A', null, token(1), undefined, otherId)).code, 'not_found');
    assert.equal((await claim(1, 'NOT-SELECTED', null, token(1))).code, 'unknown_case');
    await db.exec('reset role');
    const routines = (await db.query("select proname,prosecdef from pg_proc where proname in ('certification_save_case_draft','certification_claim_case_evaluation','certification_release_case_evaluation','certification_finalize_case_evaluation')")).rows;
    assert.equal(routines.length, 4);
    assert.ok(routines.every((r) => r.prosecdef === false));
    for (const role of ['anon', 'authenticated']) {
      await db.exec(`set role ${role}`);
      await assert.rejects(db.query('select * from public.certification_case_evaluations'), /permission denied/);
      await assert.rejects(claim(1, 'CASE-A', null, token(1)), /permission denied/);
      await assert.rejects(draft(1, 'CASE-A', {}), /permission denied/);
      await assert.rejects(release(1, 'CASE-A', token(1)), /permission denied/);
      await assert.rejects(finalize(1, 'CASE-A', token(1)), /permission denied/);
      await db.exec('reset role');
    }
    await db.exec('set role service_role');
    await assert.rejects(db.query('update public.certification_case_evaluations set case_score=0 where false'), /permission denied/);
    await assert.rejects(db.query('delete from public.certification_case_evaluations where false'), /permission denied/);
  });

  await t.test('same-case claims compare the observed token and save answers before evaluation', async () => {
    assert.equal((await claim(1, 'CASE-A', null, token(1))).ok, true);
    assert.equal((await claim(1, 'CASE-A', null, token(2))).code, 'lock_conflict');
    assert.equal((await row(1)).part2_case_state['CASE-A'].responses.pA, 'Synthetic response.');
    assert.deepEqual(await draft(1, 'CASE-A', { pA: 'Late autosave' }), { saved: false, reason: 'case_evaluating' });
    assert.equal((await row(1)).part2_case_state['CASE-A'].evalInFlightAt, token(1));
    assert.equal((await release(1, 'CASE-A', token(2))).ok, false);
    assert.equal((await row(1)).part2_case_state['CASE-A'].evalInFlightAt, token(1));
  });

  await t.test('sibling drafts and case finalizations preserve evidence, original versions, and component arithmetic', async () => {
    assert.equal((await claim(1, 'CASE-B', null, token(2))).ok, true);
    const a = await finalize(1, 'CASE-A', token(1), 0.7);
    assert.equal(a.part2Complete, false);
    assert.equal((await row(1)).part2_case_state['CASE-B'].evalInFlightAt, token(2));
    assert.deepEqual(await draft(1, 'CASE-A', { pA: 'Late overwrite' }), { saved: false, reason: 'case_locked' });
    const b = await finalize(1, 'CASE-B', token(2), 0.75);
    assert.equal(b.part2Complete, true);
    const current = await row(1);
    assert.equal(current.status, 'part2_locked');
    assert.equal(Number(current.applied_cases_score), (0.7 + 0.75) / 2);
    assert.equal(current.part2_case_state['CASE-A'].score, 0.7);
    assert.equal(current.part2_case_state['CASE-B'].score, 0.75);
    assert.ok(!JSON.stringify(current).includes('PRIVATE'));
    assert.ok(!JSON.stringify(current).includes('criterionResults'));
    const stored = await audits(1);
    assert.equal(stored.length, 2);
    assert.equal(stored[0].assessment_version, 'assessment-original');
    assert.equal(stored[0].bank_version, 'bank-original');
    assert.equal(stored[0].standard_version, 'standard-original');
    assert.deepEqual(stored[0].part_results, evidence.part_results);
    assert.equal(stored[0].response_fingerprint, evidence.response_fingerprint);
    const replay = await finalize(1, 'CASE-A', 'old-token', 0.1, { ...evidence, evaluator_version: 'overwrite-attempt' });
    assert.equal(replay.alreadySubmitted, true);
    assert.equal(replay.caseScore, 0.7);
    assert.deepEqual(await audits(1), stored);
    // Existing own-row SELECT is intentionally still allowed; private
    // content must remain absent even through a direct Supabase read.
    await db.exec('reset role');
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [userId]);
    await db.exec('set role authenticated');
    assert.equal((await row(1)).id, attemptId(1));
    await assert.rejects(audits(1), /permission denied/);
    await db.exec('reset role; set role service_role');
  });

  await t.test('failure release and stale evaluator completion cannot erase a reclaimed result or sibling draft', async () => {
    await createAttempt(2);
    await claim(2, 'CASE-A', null, token(3));
    assert.equal((await draft(2, 'CASE-B', { pA: 'Sibling draft.' })).saved, true);
    assert.equal((await release(2, 'CASE-A', token(3))).ok, true);
    const afterFailure = await row(2);
    assert.equal(afterFailure.part2_case_state['CASE-A'].submitted, false);
    assert.equal(afterFailure.part2_case_state['CASE-A'].responses.pA, 'Synthetic response.');
    assert.equal(afterFailure.part2_case_state['CASE-B'].responses.pA, 'Sibling draft.');
    assert.equal((await audits(2)).length, 0);
    await claim(2, 'CASE-A', null, token(4));
    // Same CAS semantics as a retry replacing an expired lock.
    await claim(2, 'CASE-A', token(4), token(5));
    assert.equal((await finalize(2, 'CASE-A', token(4))).code, 'lock_conflict');
    assert.equal((await release(2, 'CASE-A', token(4))).ok, false);
    assert.equal((await row(2)).part2_case_state['CASE-A'].evalInFlightAt, token(5));
    await finalize(2, 'CASE-A', token(5));
    assert.equal((await audits(2)).length, 1);
    assert.equal((await row(2)).part2_case_state['CASE-B'].responses.pA, 'Sibling draft.');
  });

  await t.test('a failed authoritative update rolls back the previously inserted private evidence', async () => {
    await createAttempt(3, ['CASE-A']);
    await claim(3, 'CASE-A', null, token(6));
    await db.exec('reset role');
    await db.exec(`create function public.synthetic_fail_case_commit() returns trigger language plpgsql as $$
      begin if new.id='${attemptId(3)}'::uuid and new.status='part2_locked' then raise exception 'synthetic commit failure'; end if; return new; end; $$;
      create trigger synthetic_fail_case_commit before update on public.certification_attempts for each row execute function public.synthetic_fail_case_commit();`);
    await db.exec('set role service_role');
    await assert.rejects(finalize(3, 'CASE-A', token(6)), /synthetic commit failure/);
    assert.equal((await audits(3)).length, 0, 'no orphan audit row survives a failed score commit');
    assert.equal((await row(3)).part2_case_state['CASE-A'].submitted, false);
    assert.equal((await row(3)).part2_case_state['CASE-A'].evalInFlightAt, token(6));
    await db.exec('reset role; drop trigger synthetic_fail_case_commit on public.certification_attempts; set role service_role');
    await assert.rejects(finalize(3, 'CASE-A', token(6), 0.7, { ...evidence, rubric_fingerprint: 'invalid' }), /check constraint/);
    assert.equal((await row(3)).part2_case_state['CASE-A'].submitted, false);
    assert.equal((await audits(3)).length, 0);
    assert.equal((await finalize(3, 'CASE-A', token(6))).part2Complete, true);
    assert.equal((await audits(3)).length, 1);
  });
});
