/* ═══════════════════════════════════════════════════════════════
   Intentionally submit + lock one Applied Practitioner Case.
   ---------------------------------------------------------------
   POST /api/certification/submit-case
   Headers: Authorization: Bearer <supabase access token>
   Body: { attemptId, caseId, responses: { "<partId>": ... } }

   Deterministic parts (single-best-answer / multi-select / sequencing) are
   scored here directly. Any structured-short-response part is evaluated via
   Cadence server-side (functions/_lib/certification/cadence-grader.mjs) —
   the rubric never reaches the client. Once every selected case is
   submitted, Part II locks as a whole and the attempt advances toward
   Part III.

   Rate-limited the same way as submit-interview-turn.js (Phase 0D, see
   docs/course-audit/00-cadence-launch-sweep-build-contract.md Section 12)
   — checked before any attempt state is read, so a rejection never
   consumes a case submission or looks like a failed evaluation.
   ═══════════════════════════════════════════════════════════════ */

import { json, hasSupabaseEnv, resolveUser, supabaseRest, COURSE_SLUG } from '../../_lib/certification/auth.mjs';
import { resolveAttemptContent } from '../../_lib/certification/attempt-content.mjs';
import { isApprovedForProduction } from '../../_lib/certification/content-schema.mjs';
import { scoreCaseSubmission, validateCaseScoringInputs } from '../../_lib/certification/scoring.mjs';
import { evaluateStructuredCasePart } from '../../_lib/certification/cadence-grader.mjs';
import { buildPrivateCaseEvidence } from '../../_lib/certification/case-evaluation-evidence.mjs';
import { checkRateLimit } from '../../_lib/cadence/rate-limit.mjs';
import { isTurnLockActive, claimTurnLock } from '../../_lib/cadence/turn-lock.mjs';

// A full attempt only ever submits 4 cases; generous on purpose so a
// legitimate retry after a network hiccup is never mistaken for abuse.
const RATE_LIMIT = { perMinute: 10, perDay: 60 };

export async function onRequestPost(context) {
  const { request, env } = context;
  if (!hasSupabaseEnv(env)) return json({ error: 'Misconfigured' }, 500);

  const { user, errorResponse } = await resolveUser(env, request);
  if (errorResponse) return errorResponse;

  const limited = checkRateLimit(`case:${user.id}`, RATE_LIMIT);
  if (limited) {
    return json({
      error: limited === 'minute'
        ? 'Cadence needs a short breather — try again in a minute.'
        : 'Daily case-submission limit reached — this resets tomorrow. Your progress is saved.',
    }, 429);
  }

  let body;
  try {
    body = await request.json();
  } catch (_) {
    return json({ error: 'Invalid request body.' }, 400);
  }
  const { attemptId, caseId, responses } = body || {};
  if (!attemptId || typeof caseId !== 'string' || !caseId ||
      (responses !== undefined && (responses === null || typeof responses !== 'object' || Array.isArray(responses)))) {
    return json({ error: 'Invalid request.' }, 400);
  }

  const params = new URLSearchParams({ select: '*', id: `eq.${attemptId}`, user_id: `eq.${user.id}`, limit: '1' });
  const res = await supabaseRest(env, `certification_attempts?${params}`);
  if (!res.ok || !Array.isArray(res.body) || !res.body.length) return json({ error: 'Attempt not found.' }, 404);
  const attempt = res.body[0];

  if (!(attempt.part2_selected_ids || []).includes(caseId)) return json({ error: 'Unknown case for this attempt.' }, 400);

  const caseState = { ...(attempt.part2_case_state || {}) };
  if (caseState[caseId] && caseState[caseId].submitted) {
    return json({ locked: true, alreadySubmitted: true, caseScore: caseState[caseId].score, part2Complete: attempt.status !== 'part1_locked' });
  }
  if (attempt.status !== 'part1_locked') return json({ error: 'Part II is not currently active for this attempt.' }, 409);

  const priorInFlight = (caseState[caseId] && caseState[caseId].evalInFlightAt) || null;
  if (isTurnLockActive(priorInFlight)) {
    return json({ error: 'This case is already being evaluated. Please wait a moment.', inFlight: true }, 409);
  }

  const resolved = resolveAttemptContent(attempt);
  // Never label a current-bank evaluation as an unsupported historical bank.
  // Historical submitted cases above remain immutable and replayable.
  if (!resolved.ok || attempt.course_slug !== COURSE_SLUG) {
    return json({ error: 'The assessment version for this attempt is unavailable. Please contact AIMT before submitting.' }, 503);
  }
  const { banks, config } = resolved;
  const caseDef = banks.caseBank.find((c) => c.id === caseId);
  if (!isApprovedForProduction(caseDef)) return json({ error: 'Assessment content unavailable.' }, 503);
  try {
    validateCaseScoringInputs(caseDef, responses || {}, { scoringPolicy: config.partII.scoringPolicy });
  } catch (error) {
    return json({ error: error.code === 'INVALID_CASE_SCORING_RESPONSE'
      ? 'One or more case selections are invalid. Refresh the assessment and try again.'
      : 'Assessment scoring is unavailable. Please contact AIMT.' }, error.code === 'INVALID_CASE_SCORING_RESPONSE' ? 400 : 503);
  }

  // Service-only row-locked CAS merges this case into the current map and
  // saves the response before any provider call. Never overwrite sibling
  // cases from this request's older snapshot.
  const lockToken = claimTurnLock();
  const identity = { p_attempt_id: attemptId, p_user_id: user.id, p_case_id: caseId, p_lock_token: lockToken };
  let claim;
  try {
    claim = await supabaseRest(env, 'rpc/certification_claim_case_evaluation', {
      method: 'POST',
      body: JSON.stringify({ ...identity, p_previous_lock: priorInFlight, p_responses: responses || {} }),
    });
  } catch (_) {
    return json({ error: 'Could not save the case for evaluation. Please retry submitting.' }, 503);
  }
  if (!claim.ok || !claim.body) return json({ error: 'Could not save the case for evaluation. Please retry submitting.' }, 503);
  if (!claim.body.ok) {
    return json({ error: 'This case is already being evaluated. Please wait a moment.', inFlight: true }, 409);
  }
  if (claim.body.alreadySubmitted) {
    return json({ locked: true, alreadySubmitted: true, caseScore: claim.body.caseScore, part2Complete: claim.body.part2Complete });
  }
  const finalResponses = claim.body.responses;
  async function releaseClaim() {
    // A late failed evaluator may only release its own token. If another
    // request already reclaimed or committed, this RPC changes nothing.
    try {
      await supabaseRest(env, 'rpc/certification_release_case_evaluation', { method: 'POST', body: JSON.stringify(identity) });
    } catch (_) { /* The existing stale-lock timeout still permits retry. */ }
  }

  const cadenceEvaluatedParts = {};
  let scored;
  let privateEvidence;
  try {
    if (!finalResponses || typeof finalResponses !== 'object' || Array.isArray(finalResponses)) throw new Error('Invalid saved responses');
    validateCaseScoringInputs(caseDef, finalResponses, { scoringPolicy: config.partII.scoringPolicy });
    for (const part of caseDef.parts) {
      if (part.type === 'structured-short-response') {
        const studentText = String(finalResponses[part.id] || '');
        cadenceEvaluatedParts[part.id] = await evaluateStructuredCasePart(env, {
          scenario: caseDef.scenario,
          part,
          studentResponse: studentText,
        });
      }
    }
    scored = scoreCaseSubmission(caseDef, finalResponses, { cadenceEvaluatedParts, scoringPolicy: config.partII.scoringPolicy });
    privateEvidence = await buildPrivateCaseEvidence({ caseDef, responses: finalResponses, scored, cadenceEvaluatedParts });
  } catch (_) {
    await releaseClaim();
    return json({ error: 'Evaluation temporarily unavailable — your response was saved. Please retry submitting.' }, 502);
  }

  const lastEvaluated = Object.values(cadenceEvaluatedParts).find((p) => p && p.modelInfo);
  const lastGradedWith = lastEvaluated
    ? { provider: lastEvaluated.modelInfo.provider, modelName: lastEvaluated.modelInfo.modelName, status: lastEvaluated.modelInfo.status, registryVersion: lastEvaluated.modelInfo.registryVersion, evaluatorVersion: lastEvaluated.evaluatorVersion, rubricFingerprint: privateEvidence.rubric_fingerprint, at: new Date().toISOString() }
    : null;
  let update;
  try {
    update = await supabaseRest(env, 'rpc/certification_finalize_case_evaluation', {
      method: 'POST',
      body: JSON.stringify({ ...identity, p_case_score: scored.percent, p_evidence_points: scored.evidencePoints,
        p_last_graded_with: lastGradedWith, p_evaluation: privateEvidence }),
    });
  } catch (_) {
    // The commit may have succeeded even if its response was lost. A retry
    // replays the immutable result; releaseClaim cannot erase a submitted case.
  }
  if (!update || !update.ok || !update.body) {
    await releaseClaim();
    return json({ error: 'Could not confirm the case submission — your response was saved. Please retry submitting.' }, 502);
  }
  if (!update.body.ok) return json({ error: 'This case evaluation was superseded. Please refresh before retrying.', inFlight: true }, 409);
  return json({ locked: true, alreadySubmitted: !!update.body.alreadySubmitted, caseScore: update.body.caseScore, part2Complete: update.body.part2Complete });
}
