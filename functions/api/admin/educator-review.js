// Explicit, owner/admin-only access to submitted assessment evidence and
// educator decisions. Never mounted on a student API or public JSON route.
import { resolveAdmin } from '../../_lib/admin/auth.mjs';
import { supabaseRest } from '../../_lib/certification/auth.mjs';
import { resolveAttemptContent } from '../../_lib/certification/attempt-content.mjs';
import {
  EducatorReviewError, validateReviewScope, validateRevision, normalizeReview,
  readinessIssue, matchesReviewBank, projectEducatorAttempt, normalizeReferenceImport,
} from '../../_lib/admin/educator-review.mjs';
import {
  correctionReadinessIssue, normalizeCorrectionReason, computeReviewedResultCorrection,
  buildCorrectionPreview, projectResultCorrection,
} from '../../_lib/admin/result-correction.mjs';
import { ASSESSMENT_VERSION_V1 } from '../../_lib/certification/assessment-config.mjs';

// Approval binds the complete locked source row, including timestamps and
// safe correction markers. Only explicit projections leave this endpoint.
const ATTEMPT_FIELDS = '*';

function privateJson(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: {
    'Content-Type': 'application/json', 'Cache-Control': 'private, no-store',
    'Vary': 'Authorization', 'X-Content-Type-Options': 'nosniff',
  } });
}

async function resolveEducator(env, request) {
  // The established Admin sign-in can bootstrap its owner. Opening this
  // sensitive endpoint itself must never create or bootstrap a principal.
  const actor = await resolveAdmin(env, request, ['owner', 'admin'], { bootstrap: false });
  if (actor.errorResponse) {
    const body = await actor.errorResponse.json().catch(() => ({ error: 'Admin access required.' }));
    return { response: privateJson(body, actor.errorResponse.status) };
  }
  return { actor };
}

async function readRows(env, table, params, { setup = false } = {}) {
  const result = await supabaseRest(env, `${table}?${new URLSearchParams(params)}`);
  if (!result.ok || !Array.isArray(result.body)) {
    throw new EducatorReviewError(setup ? 'Educator review storage is unavailable. Complete the approved database setup before using this feature.' : 'Could not verify the assessment record. Please reload.', 503);
  }
  return result.body;
}

async function loadReviewContext(env, scope) {
  const requests = await readRows(env, 'certification_educator_requests', {
    select: 'id,user_id,course_slug,attempt_id,status,attempt4_authorized,authorized_by,authorized_at,requested_at',
    id: `eq.${scope.requestId}`, user_id: `eq.${scope.userId}`, course_slug: `eq.${scope.courseSlug}`, limit: '1',
  });
  if (!requests.length) throw new EducatorReviewError('Educator request not found for this student and course.', 404);
  const request = requests[0];
  const [attempts, reviews, corrections, authorizations] = await Promise.all([
    readRows(env, 'certification_attempts', { select: ATTEMPT_FIELDS, user_id: `eq.${scope.userId}`, course_slug: `eq.${scope.courseSlug}`, order: 'attempt_number.desc', limit: '20' }),
    readRows(env, 'certification_educator_reviews', { select: 'request_id,user_id,course_slug,attempt_id,review,revision,updated_at,updated_by', request_id: `eq.${scope.requestId}`, user_id: `eq.${scope.userId}`, course_slug: `eq.${scope.courseSlug}`, limit: '1' }, { setup: true }),
    readRows(env, 'certification_result_corrections', { select: '*', request_id: `eq.${scope.requestId}`, user_id: `eq.${scope.userId}`, course_slug: `eq.${scope.courseSlug}`, limit: '1' }, { setup: true }),
    // Requests may be duplicated by concurrent student submissions. Check
    // authorization across this attempt, not just the opened request.
    readRows(env, 'certification_educator_requests', { select: 'id', user_id: `eq.${scope.userId}`, course_slug: `eq.${scope.courseSlug}`,
      attempt_id: `eq.${request.attempt_id}`, attempt4_authorized: 'eq.true', limit: '1' }),
  ]);
  if (!attempts.some((row) => row.id === request.attempt_id && row.user_id === scope.userId && row.course_slug === scope.courseSlug)) {
    throw new EducatorReviewError('The educator request does not match an assessment record.', 409);
  }
  const correction = corrections[0] || null;
  const requestedAttempt = attempts.find(row => row.id === request.attempt_id);
  if ((correction && (correction.attempt_id !== requestedAttempt.id || requestedAttempt.result_correction_id !== correction.id)) ||
      (!correction && requestedAttempt.result_correction_id)) {
    throw new EducatorReviewError('The reviewed result and its preserved evidence could not be verified. Reload or contact the administrator.', 503);
  }
  return { request, attempts, review: reviews[0] || null, correction,
    attempt4Authorized: request.attempt4_authorized === true || authorizations.length > 0 };
}

function eligibilityIssue(context) {
  const { request, attempts } = context;
  const latest = attempts[0];
  if (!latest || latest.id !== request.attempt_id || latest.attempt_number !== 3 || latest.status !== 'scored' || latest.certification_decision !== 'not_yet_passed' || attempts.some((row) => row.certification_decision === 'pass')) {
    return 'Authorization is available only for the latest scored, unsuccessful third attempt.';
  }
  const recorded = resolveAttemptContent(latest);
  if (!recorded.ok || !matchesReviewBank(latest, recorded.banks, recorded.config)) return 'The recorded assessment version needs a matching educator review bank before authorization.';
  return null;
}

function correctionIssue(context) {
  if (context.correction) return 'This reviewed result has already been approved. Its original evidence is preserved.';
  if (context.attempt4Authorized) return 'Attempt four has already been authorized. This correction path is no longer available.';
  const issue = eligibilityIssue(context);
  if (issue) return issue;
  if (context.attempts[0].assessment_version !== ASSESSMENT_VERSION_V1) return 'This correction applies only to original V1 assessments affected by the former all-or-nothing case policy.';
  return correctionReadinessIssue(context.review?.review);
}

async function correctionEvaluations(env, scope, attemptId) {
  return readRows(env, 'certification_case_evaluations', { select: '*',
    user_id: `eq.${scope.userId}`, course_slug: `eq.${scope.courseSlug}`, attempt_id: `eq.${attemptId}`, limit: '20' }, { setup: true });
}

async function handleResultCorrection(env, actor, body) {
  const approval = body.action === 'approve_reviewed_result';
  const fields = new Set(['action', 'userId', 'requestId', 'courseSlug', 'expectedRevision',
    ...(approval ? ['previewFingerprint', 'reason', 'confirm'] : [])]);
  if (Object.keys(body).some(key => !fields.has(key))) throw new EducatorReviewError('Unexpected correction field. Scores are calculated from the original record by the server.');
  const scope = validateReviewScope(body);
  const revision = validateRevision(body.expectedRevision, { authorization: true });
  if (approval && (body.confirm !== true || typeof body.previewFingerprint !== 'string' || !/^sha256:[0-9a-f]{64}$/.test(body.previewFingerprint))) {
    throw new EducatorReviewError('Preview the result and explicitly confirm that exact correction before approving.');
  }
  const reason = approval ? normalizeCorrectionReason(body.reason) : null;
  const context = await loadReviewContext(env, scope);
  let correction, expectedAttempt;
  if (approval && context.correction) {
    // A lost success response may be retried. Do not turn a committed pass
    // into a misleading eligibility error or record another approval.
    const saved = context.correction;
    if (saved.review_revision !== revision || saved.preview_fingerprint !== body.previewFingerprint || saved.reason !== reason) {
      throw new EducatorReviewError('This result has already been approved. Reload to view its preserved correction record.', 409);
    }
    correction = saved.corrected_result; expectedAttempt = saved.original_attempt;
  } else {
    const issue = correctionIssue(context);
    if (issue) throw new EducatorReviewError(issue, 409);
    if (context.review.revision !== revision) throw new EducatorReviewError('The educator notes changed. Reload and preview the saved review again.', 409);
    expectedAttempt = context.attempts[0];
    const evaluations = await correctionEvaluations(env, scope, expectedAttempt.id);
    correction = await computeReviewedResultCorrection(expectedAttempt, evaluations);
    const preview = await buildCorrectionPreview(context, correction);
    if (!approval) return privateJson({ ok: true, preview });
    if (preview.fingerprint !== body.previewFingerprint) throw new EducatorReviewError('The assessment or saved review changed after preview. Reload and preview it again before approving.', 409);
    if (!preview.eligible) throw new EducatorReviewError(preview.issue, 409);
  }
  // SQL repeats role, source, revision, readiness and all gate checks under
  // the same locks as Attempt 4. Snapshot, pass and audit commit together.
  const result = await supabaseRest(env, 'rpc/admin_approve_reviewed_result', { method: 'POST', body: JSON.stringify({
    p_actor_user_id: actor.user.id, p_actor_email: actor.user.email || null,
    p_request_id: scope.requestId, p_user_id: scope.userId, p_course_slug: scope.courseSlug,
    p_expected_revision: revision, p_expected_attempt: expectedAttempt, p_correction: correction,
    p_reason: reason, p_preview_fingerprint: body.previewFingerprint,
  }) });
  if (!result.ok) throw rpcError(result);
  return privateJson({ ok: true, ...result.body, notificationSent: false, certificateIssued: false });
}

function rpcError(result) {
  const code = result.body?.code;
  if (code === 'PT409' || result.status === 409) return new EducatorReviewError(String(result.body?.message || 'This review or assessment changed. Reload before continuing; your previous save has not been overwritten.').slice(0, 300), 409);
  if (code === 'PT403' || result.status === 403) return new EducatorReviewError('Owner or admin access is required.', 403);
  if (code === 'PT400' || result.status === 400) return new EducatorReviewError(result.body?.message || 'Review the session details and try again.', 400);
  if (code === 'PT404' || result.status === 404 && code !== 'PGRST202') return new EducatorReviewError('The requested educator record was not found.', 404);
  return new EducatorReviewError('The educator action could not be committed. No success is confirmed; reload to check the authoritative record.', 503);
}

export async function onRequestGet({ request, env }) {
  const identity = await resolveEducator(env, request);
  if (identity.response) return identity.response;
  try {
    const url = new URL(request.url);
    const scope = validateReviewScope(Object.fromEntries(url.searchParams));
    const context = await loadReviewContext(env, scope);
    const scored = context.attempts.filter((row) => row.status === 'scored');
    const versions = [...new Set(scored.map((row) => row.bank_version))];
    const [references, evaluations] = await Promise.all([
      versions.length ? readRows(env, 'certification_educator_references', {
        select: 'course_slug,assessment_version,standard_version,bank_version,item_id,part_id,example_answer,reference_version,source_ref,reviewed_by,reviewed_at',
        course_slug: `eq.${scope.courseSlug}`, bank_version: `in.(${versions.map((v) => '"' + String(v).replace(/["\\]/g, '') + '"').join(',')})`,
        order: 'reviewed_at.desc', limit: '1000',
      }, { setup: true }) : [],
      scored.length ? readRows(env, 'certification_case_evaluations', {
        select: 'attempt_id,case_id,user_id,course_slug,assessment_version,standard_version,bank_version,case_version,evaluator_version,rubric_fingerprint,response_fingerprint,part_results,created_at',
        user_id: `eq.${scope.userId}`, course_slug: `eq.${scope.courseSlug}`, attempt_id: `in.(${scored.map((row) => row.id).join(',')})`, limit: '100',
      }, { setup: true }) : [],
    ]);
    const issue = eligibilityIssue(context);
    return privateJson({
      request: context.request, review: context.review,
      resultCorrection: projectResultCorrection(context.correction),
      canPreviewCorrection: !correctionIssue(context), correctionIssue: correctionIssue(context),
      attempts: await Promise.all(scored.map((attempt) => {
        const recorded = resolveAttemptContent(attempt);
        return projectEducatorAttempt(attempt, { bank: recorded.banks, config: recorded.config, references, evaluations });
      })),
      canEdit: !context.attempt4Authorized && !issue,
      canAuthorize: !context.attempt4Authorized && !issue && !readinessIssue(context.review?.review),
      authorizationIssue: context.attempt4Authorized ? 'Attempt four has already been authorized.' : issue || readinessIssue(context.review?.review),
      referencesNotice: 'Educator examples support review. Equivalent correct reasoning is acceptable; examples are not additional grading criteria.',
    });
  } catch (error) {
    return privateJson({ error: error instanceof EducatorReviewError ? error.message : 'Unable to load the private educator review.' }, error instanceof EducatorReviewError ? error.status : 500);
  }
}

export async function onRequestPost({ request, env }) {
  const identity = await resolveEducator(env, request);
  if (identity.response) return identity.response;
  try {
    const raw = await request.text();
    if (raw.length > 500000) throw new EducatorReviewError('The request is too large.', 413);
    let body;
    try { body = JSON.parse(raw); } catch { throw new EducatorReviewError('Invalid request body.'); }
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new EducatorReviewError('Invalid request body.');
    if (body.action === 'import_references') {
      if (body.confirm !== true) throw new EducatorReviewError('Explicit review and confirmation are required before installing educator examples.');
      const recorded = resolveAttemptContent(body.entries?.[0]);
      if (!recorded.ok) throw new EducatorReviewError('Examples must identify a supported course, assessment, standard, and bank version.');
      const entries = normalizeReferenceImport(body.entries, recorded.banks, recorded.config);
      const result = await supabaseRest(env, 'rpc/admin_import_educator_references', {
        method: 'POST', body: JSON.stringify({ p_actor_user_id: identity.actor.user.id, p_actor_email: identity.actor.user.email || null, p_entries: entries }),
      });
      if (!result.ok) throw rpcError(result);
      return privateJson({ ok: true, ...result.body });
    }
    if (['preview_result_correction', 'approve_reviewed_result'].includes(body.action)) {
      return await handleResultCorrection(env, identity.actor, body);
    }
    if (!['save_review', 'authorize_attempt4'].includes(body.action)) throw new EducatorReviewError('Unknown educator action.');
    const scope = validateReviewScope(body);
    const authorize = body.action === 'authorize_attempt4';
    if (authorize && body.confirm !== true) throw new EducatorReviewError('Confirm authorization of attempt four explicitly.');
    const revision = validateRevision(body.expectedRevision, { authorization: authorize });
    const context = await loadReviewContext(env, scope);
    if (context.attempt4Authorized) throw new EducatorReviewError('Attempt four is already authorized. The saved review is preserved.', 409);
    const issue = eligibilityIssue(context);
    if (issue) throw new EducatorReviewError(issue, 409);
    if ((context.review?.revision || 0) !== revision) throw new EducatorReviewError('Another educator saved this review. Reload before continuing.', 409);
    const review = authorize ? null : normalizeReview(body.review);
    if (authorize) {
      const reason = readinessIssue(context.review?.review);
      if (reason) throw new EducatorReviewError(reason, 409);
    }
    // Atomic SQL validates the same identity, request, latest attempt and
    // revision again under a row lock. The audit record commits together
    // with the notes or authorization. No best-effort audit fallback.
    const result = await supabaseRest(env, 'rpc/admin_save_educator_review', {
      method: 'POST', body: JSON.stringify({
        p_actor_user_id: identity.actor.user.id, p_actor_email: identity.actor.user.email || null, p_request_id: scope.requestId,
        p_user_id: scope.userId, p_course_slug: scope.courseSlug,
        p_expected_revision: revision, p_action: body.action, p_review: review,
      }),
    });
    if (!result.ok) throw rpcError(result);
    return privateJson({ ok: true, ...result.body, notificationSent: false });
  } catch (error) {
    return privateJson({ error: error instanceof EducatorReviewError ? error.message : 'Unable to complete the educator action.' }, error instanceof EducatorReviewError ? error.status : 500);
  }
}
