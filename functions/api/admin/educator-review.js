// Explicit, owner/admin-only access to submitted assessment evidence and
// educator decisions. Never mounted on a student API or public JSON route.
import { resolveAdmin } from '../../_lib/admin/auth.mjs';
import { supabaseRest } from '../../_lib/certification/auth.mjs';
import { resolveAttemptContent } from '../../_lib/certification/attempt-content.mjs';
import {
  EducatorReviewError, validateReviewScope, validateRevision, normalizeReview,
  readinessIssue, matchesReviewBank, projectEducatorAttempt, normalizeReferenceImport,
} from '../../_lib/admin/educator-review.mjs';

const ATTEMPT_FIELDS = 'id,user_id,course_slug,assessment_version,standard_version,bank_version,attempt_number,status,part1_selected_ids,part1_responses,knowledge_score,part2_selected_ids,part2_case_state,applied_cases_score,part3_selected_ids,part3_conversation_state,interview_score,overall_score,critical_domain_results,certification_decision,decision_at';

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
  const [attempts, reviews] = await Promise.all([
    readRows(env, 'certification_attempts', { select: ATTEMPT_FIELDS, user_id: `eq.${scope.userId}`, course_slug: `eq.${scope.courseSlug}`, order: 'attempt_number.desc', limit: '20' }),
    readRows(env, 'certification_educator_reviews', { select: 'request_id,user_id,course_slug,attempt_id,review,revision,updated_at,updated_by', request_id: `eq.${scope.requestId}`, user_id: `eq.${scope.userId}`, course_slug: `eq.${scope.courseSlug}`, limit: '1' }, { setup: true }),
  ]);
  if (!attempts.some((row) => row.id === request.attempt_id && row.user_id === scope.userId && row.course_slug === scope.courseSlug)) {
    throw new EducatorReviewError('The educator request does not match an assessment record.', 409);
  }
  return { request, attempts, review: reviews[0] || null };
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
      attempts: await Promise.all(scored.map((attempt) => {
        const recorded = resolveAttemptContent(attempt);
        return projectEducatorAttempt(attempt, { bank: recorded.banks, config: recorded.config, references, evaluations });
      })),
      canEdit: !context.request.attempt4_authorized && !issue,
      canAuthorize: !context.request.attempt4_authorized && !issue && !readinessIssue(context.review?.review),
      authorizationIssue: context.request.attempt4_authorized ? 'Attempt four has already been authorized.' : issue || readinessIssue(context.review?.review),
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
    if (!['save_review', 'authorize_attempt4'].includes(body.action)) throw new EducatorReviewError('Unknown educator action.');
    const scope = validateReviewScope(body);
    const authorize = body.action === 'authorize_attempt4';
    if (authorize && body.confirm !== true) throw new EducatorReviewError('Confirm authorization of attempt four explicitly.');
    const revision = validateRevision(body.expectedRevision, { authorization: authorize });
    const context = await loadReviewContext(env, scope);
    if (context.request.attempt4_authorized) throw new EducatorReviewError('Attempt four is already authorized. The saved review is preserved.', 409);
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
