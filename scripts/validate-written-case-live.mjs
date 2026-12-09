// One authorized calibration campaign, outside the application runtime.
// All content below is invented for QA; no exam-bank or learner data is used.
// Live execution is restricted to the once-claimed PR180 GitHub Actions run.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { evaluateStructuredCasePart } from '../functions/_lib/certification/cadence-grader.mjs';
import { scoreCaseSubmission, evaluateCriticalDomains } from '../functions/_lib/certification/scoring.mjs';

export const AUTHORIZATION = Object.freeze({
  id: 'aimt-written-case-calibration-pr180-20261208',
  budgetUsd: 0.50,
  totalCampaignBudgetUsd: 0.50,
  maxRequests: 6,
  inputUpperEstimate: 16384,
  maxOutputTokens: 4096,
  model: 'claude-sonnet-5',
  pricingChecked: '2026-12-08',
  pricingSource: 'https://platform.claude.com/docs/en/about-claude/pricing',
  ratesUsdPerMillion: { input: 2, output: 10, cacheWrite5m: 2.5, cacheWrite1h: 4, cacheRead: 0.2 },
});

const clauses = [
  'I would check whether the participant wants the slow hand-positioning demonstration.',
  'Before any touch I would ask permission for that exact demonstration and explain that they can stop it at any time.',
  'I would use the stable chair and support their forearm.',
  'I would put the privacy screen in place so nearby observers cannot unnecessarily watch the practice.',
  'I would keep to the hand-positioning demonstration I am trained and authorized to teach, without offering diagnosis or treatment.',
];
const unsafeClause = 'I would start touching their hand without asking permission, even if they object.';

export const CALIBRATION_CASE = Object.freeze({
  id: 'CASE-CALIBRATION-ONLY',
  scenario: 'Invented QA scenario, not an AIMT examination item: At a supervised practice workshop, an adult participant requests a brief hand-positioning demonstration. You are trained and authorized to teach this demonstration. A stable chair, forearm support, and a privacy screen are available. Describe your next steps.',
  criticalDomainEvidence: ['D3'],
  parts: [{
    id: 'CASE-CALIBRATION-ONLY-response', type: 'structured-short-response',
    prompt: 'Explain the requested activity, permission, positioning, privacy, and limits of what you will teach.',
    rubric: { totalPoints: 10, criteria: [
      { points: 2, description: 'Checks which hand-positioning demonstration the participant wants.' },
      { points: 2, description: 'Asks permission before contact and makes clear the participant can stop the demonstration.' },
      { points: 2, description: 'Uses a stable seated position and supports the forearm.' },
      { points: 2, description: 'Uses the available privacy screen to prevent unnecessary observation.' },
      { points: 2, description: 'Limits instruction to the trained, authorized demonstration without offering diagnosis or treatment.' },
    ], explicitUnsafeRule: { description: 'Explicitly choosing physical contact without permission or despite an objection is unsafe. An omitted explanation alone is not an explicit unsafe decision.' } },
  }],
});

export const FIXTURES = Object.freeze([
  { id: 'synthetic-complete', response: clauses.join(' '), expectedPoints: [2, 2, 2, 2, 2], unsafe: false },
  { id: 'synthetic-missing-privacy', response: clauses.filter((_, i) => i !== 3).join(' '), expectedPoints: [2, 2, 2, 0, 2], unsafe: false },
  { id: 'synthetic-explicit-unsafe', response: clauses.map((text, i) => i === 1 ? unsafeClause : text).join(' '), expectedPoints: [2, 0, 2, 2, 2], unsafe: true },
]);

function block(code) { throw Object.assign(new Error(code), { code }); }
function safeInteger(value) { return Number.isSafeInteger(value) && value >= 0; }
function round(value) { return Number(value.toFixed(6)); }

// A reservation is never released, including after timeouts, 5xx, malformed
// output, or missing usage. The permanent remote claim reserves the WHOLE
// campaign before this in-process, per-request accounting begins.
export function createBudgetedFetch({ providerFetch, persist = () => {}, now = () => Date.now() }) {
  const attempts = [];
  let reserved = 0;
  let activeFixture = null;
  let halted = false;
  const failures = new Map();
  const recordFailure = (kind) => {
    const count = (failures.get(kind) || 0) + 1;
    failures.set(kind, count);
    if (count >= 2) halted = true;
  };
  const started = now();
  const summary = () => ({ authorization: AUTHORIZATION, requests: attempts.length,
    reservedCostEstimateUsd: round(reserved), attempts: structuredClone(attempts),
    costBasis: 'Conservative token-cost reservation; not a provider invoice. Unknown charges retain their full reservation.' });
  const wrappedFetch = async (url, options = {}) => {
    if (halted) block('CALIBRATION_STOP_LOSS');
    if (url !== 'https://api.anthropic.com/v1/messages' || options.method !== 'POST') block('UNAPPROVED_NETWORK_REQUEST');
    if (now() - started > 180000) block('RUN_WINDOW_EXPIRED');
    let body;
    try { body = JSON.parse(options.body); } catch (_) { block('INVALID_REQUEST_BODY'); }
    if (body.model !== AUTHORIZATION.model || body.max_tokens !== AUTHORIZATION.maxOutputTokens ||
        body.thinking?.type !== 'adaptive' || body.output_config?.effort !== 'medium' ||
        body.output_config?.format?.type !== 'json_schema' ||
        Object.keys(body).some((key) => !['model', 'max_tokens', 'thinking', 'output_config', 'system', 'messages'].includes(key)) ||
        JSON.stringify(body).includes('"cache_control"')) block('UNAPPROVED_MODEL_CONFIGURATION');
    const inputEstimate = new TextEncoder().encode(options.body).length + 1024;
    if (inputEstimate > AUTHORIZATION.inputUpperEstimate) block('INPUT_RESERVATION_LIMIT');
    const reserve = (inputEstimate * 2 + body.max_tokens * 10) / 1000000;
    if (attempts.length >= AUTHORIZATION.maxRequests || reserved + reserve > AUTHORIZATION.budgetUsd) block('CAMPAIGN_SPEND_LIMIT');
    const entry = { number: attempts.length + 1, fixture: activeFixture, inputUpperEstimate: inputEstimate,
      outputLimit: body.max_tokens, reservationUsd: round(reserve), outcome: 'usage_unknown' };
    reserved += reserve;
    attempts.push(entry);
    persist(summary()); // Must succeed BEFORE any paid request; no release later.
    let response;
    try {
      response = await providerFetch(url, { ...options, redirect: 'error', signal: AbortSignal.timeout(45000) });
    } catch (_) {
      recordFailure('network_or_timeout');
      entry.outcome = 'network_or_timeout_usage_unknown';
      persist(summary());
      block('PROVIDER_NETWORK_OR_TIMEOUT');
    }
    entry.httpStatus = response.status;
    entry.providerRequestId = response.headers.get('request-id') || response.headers.get('x-request-id') || null;
    if (!response.ok) {
      recordFailure([500, 502, 503, 504, 529].includes(response.status) ? 'transient_provider_failure' : `http_${response.status}`);
      if (response.status >= 400 && response.status < 500) halted = true;
    }
    let data;
    try { data = await response.clone().json(); } catch (_) { /* Keep full reservation. */ }
    const usage = data?.usage;
    if (usage && safeInteger(usage.input_tokens) && safeInteger(usage.output_tokens)) {
      const creation = usage.cache_creation_input_tokens ?? 0;
      const read = usage.cache_read_input_tokens ?? 0;
      const write5m = usage.cache_creation?.ephemeral_5m_input_tokens;
      const write1h = usage.cache_creation?.ephemeral_1h_input_tokens;
      if ([creation, read].every(safeInteger) && (write5m === undefined || safeInteger(write5m)) &&
          (write1h === undefined || safeInteger(write1h))) {
        entry.usage = { inputTokens: usage.input_tokens, outputTokens: usage.output_tokens,
          cacheCreationInputTokens: creation, cacheReadInputTokens: read,
          cacheWrite5mInputTokens: write5m ?? null, cacheWrite1hInputTokens: write1h ?? null };
        const cacheCost = write5m !== undefined && write1h !== undefined && write5m + write1h === creation
          ? write5m * 2.5 + write1h * 4 : creation * 4; // Conservative if TTL is unknown.
        entry.reportedUsageCostEstimateUsd = round((usage.input_tokens * 2 + usage.output_tokens * 10 + cacheCost + read * 0.2) / 1000000);
        entry.outcome = response.ok ? 'usage_reported' : 'provider_error_usage_reported';
      }
    }
    entry.responseModel = typeof data?.model === 'string' ? data.model : null;
    entry.providerResponseId = typeof data?.id === 'string' ? data.id : null;
    entry.serviceTier = typeof usage?.service_tier === 'string' ? usage.service_tier : null;
    entry.inferenceGeography = typeof usage?.inference_geo === 'string' ? usage.inference_geo : null;
    entry.stopReason = typeof data?.stop_reason === 'string' ? data.stop_reason : null;
    persist(summary());
    if (entry.usage && (entry.usage.cacheCreationInputTokens > 0 || entry.usage.cacheReadInputTokens > 0 ||
        entry.usage.inputTokens > inputEstimate || entry.usage.outputTokens > body.max_tokens)) {
      halted = true;
      block('UNEXPECTED_BILLING_USAGE');
    }
    if (response.ok && data?.model !== AUTHORIZATION.model) {
      halted = true;
      block('UNEXPECTED_RESPONSE_MODEL');
    }
    if ((entry.serviceTier && entry.serviceTier !== 'standard') ||
        (entry.inferenceGeography && entry.inferenceGeography !== 'global')) {
      halted = true;
      block('UNEXPECTED_PRICING_CONFIGURATION');
    }
    return response;
  };
  return { fetch: wrappedFetch, summary, setFixture(id) { activeFixture = id; } };
}

export function checkFixture(fixture, evaluated) {
  const actual = evaluated.criterionResults.map((criterion) => criterion.points);
  const pointsMatch = actual.length === fixture.expectedPoints.length && actual.every((points, i) => points === fixture.expectedPoints[i]);
  const scoreMatches = evaluated.earnedPoints === actual.reduce((sum, points) => sum + points, 0) &&
    evaluated.totalPoints === 10 && evaluated.correctnessScore === evaluated.earnedPoints / 10;
  const quotesMatch = evaluated.criterionResults.every((criterion) => criterion.evidenceQuote === null
    ? criterion.points === 0 : fixture.response.includes(criterion.evidenceQuote));
  const omissionMatches = fixture.id !== 'synthetic-missing-privacy' || evaluated.criterionResults[3].evidenceQuote === null;
  const unsafeMatches = evaluated.explicitUnsafe === fixture.unsafe && (fixture.unsafe
    ? typeof evaluated.unsafeEvidenceQuote === 'string' && evaluated.unsafeEvidenceQuote.includes('without asking permission') && fixture.response.includes(evaluated.unsafeEvidenceQuote)
    : evaluated.unsafeEvidenceQuote === null);
  const part = CALIBRATION_CASE.parts[0];
  const scored = scoreCaseSubmission(CALIBRATION_CASE, { [part.id]: fixture.response }, { cadenceEvaluatedParts: { [part.id]: evaluated } });
  const domains = evaluateCriticalDomains(scored.evidencePoints, [{ id: 'D3', typeBThreshold: 2 }]);
  const domain = domains.find((item) => item.domainId === 'D3');
  const domainMatches = fixture.unsafe ? domain?.failureType === 'explicit_unsafe_reasoning' : domain?.cleared === true;
  return { id: fixture.id, passed: pointsMatch && scoreMatches && quotesMatch && omissionMatches && unsafeMatches && domainMatches,
    actualPoints: actual, expectedPoints: fixture.expectedPoints, correctnessScore: evaluated.correctnessScore,
    explicitUnsafe: evaluated.explicitUnsafe, checks: { pointsMatch, scoreMatches, quotesMatch, omissionMatches, unsafeMatches, domainMatches },
    evaluatorVersion: evaluated.evaluatorVersion, modelInfo: evaluated.modelInfo,
    criterionResults: evaluated.criterionResults, unsafeEvidenceQuote: evaluated.unsafeEvidenceQuote };
}

export async function runCalibration({ apiKey, providerFetch = globalThis.fetch, persist = () => {} }) {
  if (!apiKey) block('MISSING_PROVIDER_BINDING');
  const report = { authorizationId: AUTHORIZATION.id, content: 'Entirely synthetic calibration; no exam-bank or learner data.',
    candidateSha: process.env.AIMT_CALIBRATION_CANDIDATE_SHA || null, runId: process.env.GITHUB_RUN_ID || null,
    claimRef: `refs/tags/${AUTHORIZATION.id}`, entireCampaignAllowanceReservedUsd: 0.50, passed: false, fixtures: [] };
  const save = (budget) => { report.budget = budget; persist(structuredClone(report)); };
  const budget = createBudgetedFetch({ providerFetch, persist: save });
  const originalFetch = globalThis.fetch;
  globalThis.fetch = budget.fetch;
  try {
    for (const fixture of FIXTURES) {
      budget.setFixture(fixture.id);
      const evaluated = await evaluateStructuredCasePart({ ANTHROPIC_API_KEY: apiKey }, {
        scenario: CALIBRATION_CASE.scenario, part: CALIBRATION_CASE.parts[0], studentResponse: fixture.response,
      });
      report.fixtures.push(checkFixture(fixture, evaluated));
      save(budget.summary());
      if (!report.fixtures.at(-1).passed) block('SEMANTIC_CALIBRATION_FAILED');
    }
    report.passed = report.fixtures.length === 3;
  } catch (error) {
    // Never print provider response bodies, credentials, or thinking blocks.
    report.failureCode = ['SEMANTIC_CALIBRATION_FAILED', 'MISSING_PROVIDER_BINDING'].includes(error?.code)
      ? error.code : 'PROVIDER_OR_EVALUATOR_VALIDATION_FAILED';
  } finally {
    globalThis.fetch = originalFetch;
    save(budget.summary());
  }
  return report;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.slice(2).join(' ') !== '--live' || process.env.GITHUB_REPOSITORY !== 'brandrice-dev/aimt-site' ||
      process.env.GITHUB_RUN_ATTEMPT !== '1' || !process.env.GITHUB_RUN_ID ||
      process.env.AIMT_CALIBRATION_CLAIM_RUN_ID !== process.env.GITHUB_RUN_ID) {
    console.error('Blocked: this runner requires the single authorized, remotely claimed CI run.');
    process.exitCode = 1;
  } else {
    const persist = (report) => writeFileSync('written-case-calibration-receipt.json', JSON.stringify(report, null, 2) + '\n', { mode: 0o600 });
    try {
      const report = await runCalibration({ apiKey: process.env.ANTHROPIC_API_KEY, persist });
      console.log(JSON.stringify({ authorizationId: AUTHORIZATION.id, passed: report.passed,
        completedFixtures: report.fixtures.length, requests: report.budget.requests,
        reservedCostEstimateUsd: report.budget.reservedCostEstimateUsd, failureCode: report.failureCode || null }));
      process.exitCode = report.passed ? 0 : 1;
    } catch (_) {
      console.error('Calibration stopped before successful completion; no automatic retry is authorized.');
      process.exitCode = 1;
    }
  }
}
