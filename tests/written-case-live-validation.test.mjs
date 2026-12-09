// No provider calls: exercises the real written-case evaluator with fake fetch.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { AUTHORIZATION, CALIBRATION_CASE, FIXTURES, createBudgetedFetch, runCalibration } from '../scripts/validate-written-case-live.mjs';

function providerReply(options, { usage = true, alter = (data) => data } = {}) {
  const request = JSON.parse(options.body);
  const message = JSON.parse(request.messages[0].content);
  assert.equal(message.scenario, CALIBRATION_CASE.scenario);
  const fixture = FIXTURES.find((item) => item.response === message.studentResponse);
  assert.ok(fixture);
  const evaluation = {
    criterionResults: Object.fromEntries(fixture.expectedPoints.map((points, index) => [
      `c${index + 1}`, { points, reason: 'Synthetic rubric evidence.', evidenceQuote: points ? fixture.response : null },
    ])),
    explicitUnsafe: fixture.unsafe,
    unsafeEvidenceQuote: fixture.unsafe ? 'I would start touching their hand without asking permission, even if they object.' : null,
    patternTag: fixture.unsafe ? 'ignores_permission' : null,
  };
  return new Response(JSON.stringify(alter({ model: AUTHORIZATION.model, stop_reason: 'end_turn',
    ...(usage ? { usage: { input_tokens: 1800, output_tokens: 700 } } : {}),
    content: [{ type: 'text', text: JSON.stringify(evaluation) }],
  })), { status: 200 });
}
const body = () => ({ model: AUTHORIZATION.model, max_tokens: 4096, system: 'Synthetic.', messages: [],
  thinking: { type: 'adaptive' }, output_config: { effort: 'medium', format: { type: 'json_schema', schema: {} } } });
const request = (value = body()) => ({ method: 'POST', body: JSON.stringify(value) });
const usageReply = () => new Response(JSON.stringify({ model: AUTHORIZATION.model, usage: { input_tokens: 100, output_tokens: 100 } }));

test('exact grader completes the three novel fixtures and preserves omission versus explicit unsafe', async () => {
  let requests = 0;
  const report = await runCalibration({ apiKey: 'synthetic-not-a-secret', providerFetch: async (_, options) => {
    requests++;
    const b = JSON.parse(options.body);
    assert.equal(b.model, 'claude-sonnet-5');
    assert.equal(b.max_tokens, 4096);
    assert.equal(b.output_config.effort, 'medium');
    assert.deepEqual(b.thinking, { type: 'adaptive' });
    return providerReply(options);
  } });
  assert.equal(report.passed, true);
  assert.equal(requests, 3);
  assert.deepEqual(report.fixtures.map((item) => item.correctnessScore), [1, .8, .8]);
  assert.deepEqual(report.fixtures.map((item) => item.explicitUnsafe), [false, false, true]);
  assert.ok(report.fixtures.every((item) => Object.values(item.checks).every(Boolean)));
  assert.ok(report.budget.attempts.every((item) => item.inputUpperEstimate <= 16384));
  assert.ok(report.budget.reservedCostEstimateUsd <= .50);
});

test('every shared transport retry is separately pre-reserved', async () => {
  let requests = 0;
  const snapshots = [];
  const report = await runCalibration({ apiKey: 'synthetic-not-a-secret', persist: (value) => snapshots.push(value),
    providerFetch: async (_, options) => {
      requests++;
      assert.equal(snapshots.at(-1).budget.requests, requests);
      return requests === 1 ? new Response('{}', { status: 503 }) : providerReply(options);
    } });
  assert.equal(report.passed, true);
  assert.equal(requests, 4);
  assert.equal(report.budget.requests, 4);
  assert.equal(report.budget.attempts[0].outcome, 'usage_unknown');
  assert.ok(report.budget.attempts[0].reservationUsd > 0);
});

test('two transient provider failures halt even when their HTTP statuses differ', async () => {
  let requests = 0;
  const report = await runCalibration({ apiKey: 'synthetic-not-a-secret', providerFetch: async () => {
    requests++;
    return new Response('{}', { status: requests === 1 ? 500 : 502 });
  } });
  assert.equal(report.passed, false);
  assert.equal(requests, 2);
  assert.equal(report.budget.requests, 2);
  assert.ok(report.budget.reservedCostEstimateUsd > 0);
});

test('maximum request body and six requests reserve at most $0.442368; seventh cannot leave', async () => {
  let requests = 0;
  const budget = createBudgetedFetch({ providerFetch: async () => { requests++; return usageReply(); } });
  const b = body();
  const existing = new TextEncoder().encode(JSON.stringify(b)).length;
  b.system += 'x'.repeat(16384 - 1024 - existing);
  for (let i = 0; i < 6; i++) await budget.fetch('https://api.anthropic.com/v1/messages', request(b));
  assert.equal(budget.summary().reservedCostEstimateUsd, .442368);
  await assert.rejects(budget.fetch('https://api.anthropic.com/v1/messages', request(b)), /CAMPAIGN_SPEND_LIMIT/);
  assert.equal(requests, 6);
});

test('non-provider traffic, changed configuration, and oversized input are blocked before spending', async () => {
  let requests = 0;
  const budget = createBudgetedFetch({ providerFetch: async () => { requests++; return usageReply(); } });
  await assert.rejects(budget.fetch('https://example.test/database', request()), /UNAPPROVED_NETWORK_REQUEST/);
  for (const change of [ { model: 'different-model' }, { max_tokens: 4097 }, { thinking: { type: 'disabled' } },
    { cache_control: { type: 'ephemeral' } }, { system: 'x'.repeat(16384) } ]) {
    await assert.rejects(budget.fetch('https://api.anthropic.com/v1/messages', request({ ...body(), ...change })), /UNAPPROVED_MODEL_CONFIGURATION|INPUT_RESERVATION_LIMIT/);
  }
  assert.equal(requests, 0);
  assert.equal(budget.summary().requests, 0);
});

test('missing usage never releases reservations and requires no invented charge', async () => {
  const report = await runCalibration({ apiKey: 'synthetic-not-a-secret', providerFetch: async (_, options) => providerReply(options, { usage: false }) });
  assert.equal(report.passed, true);
  assert.equal(report.budget.requests, 3);
  assert.ok(report.budget.attempts.every((item) => item.outcome === 'usage_unknown' && !Object.hasOwn(item, 'usage')));
  assert.ok(report.budget.reservedCostEstimateUsd > 0);
});

test('truncation, schema failure, and auth failure stop without a second paid evaluation', async () => {
  for (const variant of ['truncation', 'schema', 'auth']) {
    let requests = 0;
    const report = await runCalibration({ apiKey: 'synthetic-not-a-secret', providerFetch: async (_, options) => {
      requests++;
      if (variant === 'auth') return new Response('{"error":"SENSITIVE_TEST_VALUE"}', { status: 401 });
      return providerReply(options, { alter: (data) => variant === 'truncation' ? { ...data, stop_reason: 'max_tokens' }
        : { ...data, content: [{ type: 'text', text: '{"wrong":"schema"}' }] } });
    } });
    assert.equal(requests, 1, variant);
    assert.equal(report.passed, false, variant);
    assert.equal(report.fixtures.length, 0, variant);
    assert.equal(JSON.stringify(report).includes('SENSITIVE_TEST_VALUE'), false);
  }
});

test('incorrect unsafe classification is a failed probe, not a tuning/retry loop', async () => {
  let requests = 0;
  const report = await runCalibration({ apiKey: 'synthetic-not-a-secret', providerFetch: async (_, options) => {
    requests++;
    return providerReply(options, { alter: (data) => {
      if (requests === 3) {
        const value = JSON.parse(data.content[0].text);
        value.explicitUnsafe = false;
        value.unsafeEvidenceQuote = null;
        data.content[0].text = JSON.stringify(value);
      }
      return data;
    } });
  } });
  assert.equal(requests, 3);
  assert.equal(report.passed, false);
  assert.equal(report.failureCode, 'SEMANTIC_CALIBRATION_FAILED');
  assert.equal(report.fixtures[2].checks.domainMatches, false);
});

test('a failed reservation write cannot reach the provider', async () => {
  let requests = 0;
  const budget = createBudgetedFetch({ providerFetch: async () => { requests++; return usageReply(); }, persist: () => { throw new Error('disk unavailable'); } });
  await assert.rejects(budget.fetch('https://api.anthropic.com/v1/messages', request()), /disk unavailable/);
  assert.equal(requests, 0);
});

test('live workflow pins this runner and claims the complete allowance atomically before secret binding', () => {
  const workflow = readFileSync(new URL('../.github/workflows/aimt-written-case-calibration.yml', import.meta.url), 'utf8');
  const runner = readFileSync(new URL('../scripts/validate-written-case-live.mjs', import.meta.url));
  assert.ok(workflow.includes(createHash('sha256').update(runner).digest('hex')));
  assert.match(workflow, /types: \[labeled\]/);
  assert.doesNotMatch(workflow, /workflow_dispatch:|schedule:/);
  assert.match(workflow, /github\.event\.pull_request\.number == 180/);
  assert.match(workflow, /GITHUB_RUN_ATTEMPT !== '1'/);
  assert.match(workflow, /claimed\.status !== 201/);
  assert.match(workflow, /method: 'POST', body: JSON\.stringify\(\{ ref, sha: anchor \}\)/);
  assert.doesNotMatch(workflow, /method: '(?:DELETE|PATCH)'/);
  assert.ok(workflow.indexOf("appendFileSync(process.env.GITHUB_OUTPUT, 'claimed=true") < workflow.indexOf('ANTHROPIC_API_KEY:'));
  assert.equal(runner.toString().includes('content-bank.mjs'), false);
  assert.equal(runner.toString().includes('CASE-09'), false);
});

test('remote campaign gate permits a fresh atomic claim and blocks duplicates, uncertainty, and changed heads', async () => {
  const workflow = readFileSync(new URL('../.github/workflows/aimt-written-case-calibration.yml', import.meta.url), 'utf8');
  const inline = workflow.match(/node --input-type=module <<'NODE'\n([\s\S]*?)\n\s*NODE/)[1]
    .split('\n').map((line) => line.replace(/^ {10}/, '')).filter((line) => !line.startsWith('import ')).join('\n');
  const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
  const execute = new AsyncFunction('readFileSync', 'appendFileSync', 'writeFileSync', 'createHash', 'execFileSync', 'fetch', 'process', 'AbortSignal', inline);
  const candidate = '1111111111111111111111111111111111111111';
  const anchor = 'd3665c2682472c2339dfc2b275e7ac40ab030314';
  for (const variant of ['fresh', 'duplicate', 'uncertain', 'changed_head', 'rerun', 'wrong_tree', 'missing_binding']) {
    const writes = new Map();
    let posts = 0;
    const event = { action: 'labeled', number: 180,
      label: { name: 'aimt-pr180-written-case-calibration-20261208' },
      pull_request: { head: { repo: { full_name: 'brandrice-dev/aimt-site' } }, base: { ref: 'main' } } };
    const env = { GITHUB_REPOSITORY: 'brandrice-dev/aimt-site', GITHUB_RUN_ATTEMPT: variant === 'rerun' ? '2' : '1',
      GITHUB_EVENT_PATH: 'event', EXPECTED_CANDIDATE_SHA: candidate, GITHUB_RUN_ID: '12345',
      GITHUB_STEP_SUMMARY: 'summary', GITHUB_OUTPUT: 'output', GH_TOKEN: 'synthetic-not-a-secret',
      PROVIDER_BINDING_AVAILABLE: variant === 'missing_binding' ? 'false' : 'true' };
    const api = async (url, options) => {
      if (url.endsWith('/pulls/180')) return Response.json({ state: 'open',
        head: { sha: variant === 'changed_head' ? anchor : candidate, repo: { full_name: 'brandrice-dev/aimt-site' } },
        base: { ref: 'main' }, labels: [event.label] });
      if (url.endsWith(`/git/commits/${anchor}`)) return Response.json({ sha: anchor });
      assert.equal(url.endsWith('/git/refs'), true);
      assert.equal(options.method, 'POST');
      posts++;
      if (variant === 'uncertain') throw new Error('Network response lost after possible ref creation');
      if (variant === 'duplicate') return Response.json({}, { status: 422 });
      return Response.json({ ref: `refs/tags/${AUTHORIZATION.id}`, object: { sha: anchor } }, { status: 201 });
    };
    const invoke = () => execute((path) => path === 'event' ? JSON.stringify(event) : readFileSync(path),
      (path, text) => writes.set(path, (writes.get(path) || '') + text), (path, text) => writes.set(path, text), createHash,
      (_, args) => args[1] === 'HEAD' ? candidate : variant === 'wrong_tree' ? 'wrong-tree' : 'f135f0fe0fefefd1575c0f97de64ee1ac47dbf2f',
      api, { env }, AbortSignal);
    if (variant === 'fresh') {
      await invoke();
      assert.equal(posts, 1);
      assert.equal(writes.get('output'), 'claimed=true\n');
      assert.equal(JSON.parse(writes.get('written-case-calibration-receipt.json')).entireCampaignAllowanceReservedUsd, .50);
    } else {
      await assert.rejects(invoke());
      assert.equal(writes.has('output'), false, variant);
      assert.equal(posts, ['duplicate', 'uncertain'].includes(variant) ? 1 : 0, variant);
    }
  }
});
