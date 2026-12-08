/* ═══════════════════════════════════════════════════════════════
   Resolve the Module 12 state (A/B/C/D) for the current student. The
   client is a display layer only — every field returned here is derived
   from the server-authoritative record, never from localStorage/APP_STATE.
   ---------------------------------------------------------------
   GET /api/certification/get-status
   Headers: Authorization: Bearer <supabase access token>
   ═══════════════════════════════════════════════════════════════ */

import { json, hasSupabaseEnv, resolveUser, isEntitled, hasCompletedInstructionalModules, fetchLadderGateRows, supabaseRest, COURSE_SLUG } from '../../_lib/certification/auth.mjs';
import { resolveAssessmentConfig, resolveCurrentAssessmentConfig } from '../../_lib/courses/registry.mjs';
import { determineNextAttemptEligibility } from '../../_lib/certification/attempt-ladder.mjs';

export async function onRequestGet(context) {
  const { request, env } = context;
  if (!hasSupabaseEnv(env)) return json({ error: 'Misconfigured' }, 500);

  const { user, errorResponse } = await resolveUser(env, request);
  if (errorResponse) return errorResponse;

  const entitled = await isEntitled(env, user);
  if (!entitled) return json({ error: 'No active enrollment found.' }, 403);

  const eligible = await hasCompletedInstructionalModules(env, user.id);

  const attemptsRes = await supabaseRest(
    env,
    `certification_attempts?${new URLSearchParams({
      select: 'id,attempt_number,status,certification_decision,critical_domain_results,knowledge_score,applied_cases_score,interview_score,overall_score,decision_at,started_at,assessment_version,result_correction_id,result_correction_policy,result_corrected_at',
      user_id: `eq.${user.id}`,
      course_slug: `eq.${COURSE_SLUG}`,
      order: 'attempt_number.asc',
    })}`
  );
  if (!attemptsRes.ok || !Array.isArray(attemptsRes.body)) {
    return json({ error: 'We couldn’t verify your assessment record right now. Please try again in a moment.', retryable: true }, 503);
  }
  const rows = attemptsRes.body;

  const current = resolveCurrentAssessmentConfig(COURSE_SLUG);
  if (!current.ok) return json({ error: 'Assessment configuration unavailable.' }, 500);
  const config = current.config;
  const ladderInput = rows.map((r) => ({
    attemptNumber: r.attempt_number,
    decision: r.certification_decision || null,
    criticalDomainResults: r.critical_domain_results || [],
  }));
  const gate = await fetchLadderGateRows(env, user.id);
  const ladder = determineNextAttemptEligibility({
    attempts: ladderInput,
    remediationAssignments: gate.remediationAssignments,
    educatorRequests: gate.educatorRequests,
    config,
  });
  // Certified (C) and in-progress (B) resolve before the ladder reads any
  // gate row, so they stay valid. Anything else computed from unreadable
  // gate rows could advertise a retake or a missing educator authorization
  // that isn't real -- refuse instead of guessing.
  if (!gate.ok && !ladder.alreadyCertified && ladder.resumeAttemptNumber == null) {
    return json({ error: 'We couldn’t verify your certification status right now. Please try again in a moment.', retryable: true }, 503);
  }

  let state = 'A';
  if (ladder.alreadyCertified) state = 'C';
  else if (ladder.resumeAttemptNumber != null) state = 'B';
  else if (rows.some((r) => r.certification_decision === 'not_yet_passed')) state = 'D';

  const latestFinalized = rows.filter((r) => r.certification_decision).sort((a, b) => b.attempt_number - a.attempt_number)[0] || null;
  const inProgressAttempt = rows.find((r) => r.attempt_number === ladder.resumeAttemptNumber) || null;

  let remediation = null;
  if (state === 'D' && latestFinalized) {
    // Deliberately NOT filtered to latestFinalized's attempt_id: the real
    // ladder gate (determineNextAttemptEligibility, Section 8) evaluates
    // required_before_next_attempt + completed across every remediation row
    // the student has ever been assigned, not just the most recent attempt.
    // A student who left Attempt 1's recommended-review items incomplete
    // and then also failed Attempt 2 must still see and be able to complete
    // those older items -- otherwise Attempt 3 would stay locked for a
    // reason the Remediation Plan screen never showed them.
    remediation = gate.remediationAssignments;
  }

  let educatorRequest = null;
  if (state === 'D' && latestFinalized && latestFinalized.attempt_number >= 3) {
    const latestRequest = gate.educatorRequests.find((row) => row.attempt_id === latestFinalized.id) || null; // newest matching request first
    // Keep the request visible after authorization, and project only safe
    // status fields. Private staff notes/evidence never belong in this API.
    educatorRequest = latestRequest ? {
      status: latestRequest.status,
      attempt4_authorized: latestRequest.attempt4_authorized === true,
      requested_at: latestRequest.requested_at,
    } : null;
  }

  return json({
    eligible,
    state,
    ladder,
    inProgressAttempt: inProgressAttempt
      ? { id: inProgressAttempt.id, attemptNumber: inProgressAttempt.attempt_number, status: inProgressAttempt.status }
      : null,
    performanceReview: latestFinalized
      ? {
          attemptId: latestFinalized.id,
          attemptNumber: latestFinalized.attempt_number,
          decision: latestFinalized.certification_decision,
          overallScore: latestFinalized.overall_score,
          componentScores: {
            knowledge: latestFinalized.knowledge_score,
            appliedCases: latestFinalized.applied_cases_score,
            interview: latestFinalized.interview_score,
          },
          // Resolved against the SPECIFIC version this attempt was actually
          // scored under (never "whatever's current"), per the versioned-
          // config architecture in assessment-config.mjs -- a future
          // threshold revision must never silently reinterpret what an
          // earlier attempt was actually held to. Added so the results UI
          // can show "you needed X%, you got Y%" from real data instead of
          // a client-side hardcoded duplicate.
          thresholds: (function () {
            // Fails closed (as the unknown-version throw always did) rather
            // than showing another version's or another course's numbers.
            var scoredUnder = resolveAssessmentConfig(COURSE_SLUG, latestFinalized.assessment_version);
            if (!scoredUnder.ok) throw new Error('Unresolvable assessment version: ' + latestFinalized.assessment_version);
            var cfg = scoredUnder.config;
            return { weights: cfg.weights, minimums: cfg.minimums };
          })(),
          criticalDomainResults: latestFinalized.critical_domain_results,
          decisionAt: latestFinalized.decision_at,
          // Public provenance only. The private correction ledger, original
          // snapshot and educator rationale are never read by this route.
          resultReview: latestFinalized.result_correction_id && latestFinalized.certification_decision === 'pass'
            ? { policy: latestFinalized.result_correction_policy, approvedAt: latestFinalized.result_corrected_at }
            : null,
        }
      : null,
    remediation,
    educatorRequest,
    attemptHistory: rows.map((r) => ({ attemptNumber: r.attempt_number, decision: r.certification_decision, status: r.status })),
  });
}
