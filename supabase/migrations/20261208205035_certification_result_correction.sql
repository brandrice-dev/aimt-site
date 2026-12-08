-- Bounded owner/admin approval of a reviewed V1 partial-credit correction.
-- No learner record is changed by applying this additive migration. The
-- application must recompute the allowlisted deterministic policy before
-- invoking the transaction; this is not an arbitrary manual-grade API.
-- Apply before releasing the corresponding Functions. No provider calls.

create table if not exists public.certification_result_corrections (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null unique references public.certification_educator_requests(id) on delete cascade,
  attempt_id uuid not null unique references public.certification_attempts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  course_slug text not null check (course_slug = 'headspa-mastery'),
  policy text not null check (policy = 'headspa-v1-partial-credit-review-v1'),
  original_attempt jsonb not null check (jsonb_typeof(original_attempt) = 'object'),
  corrected_result jsonb not null check (jsonb_typeof(corrected_result) = 'object'),
  review_snapshot jsonb not null check (jsonb_typeof(review_snapshot) = 'object'),
  review_revision bigint not null check (review_revision > 0),
  reason text not null check (length(btrim(reason)) between 1 and 4000),
  approved_by uuid not null references auth.users(id),
  approved_at timestamptz not null default now(),
  preview_fingerprint text not null check (preview_fingerprint ~ '^sha256:[a-f0-9]{64}$')
);

alter table public.certification_result_corrections enable row level security;
revoke all on public.certification_result_corrections from public, anon, authenticated, service_role;
grant select, insert on public.certification_result_corrections to service_role;
-- Immutable to the application role; no learner policy. This table contains
-- original answers and private review evidence. Never expose it wholesale.

alter table public.certification_attempts
  add column if not exists result_correction_id uuid,
  add column if not exists result_correction_policy text,
  add column if not exists result_corrected_at timestamptz;
-- Only safe provenance goes on the learner-readable canonical attempt.
-- Original per-case state, answers, selections and version tuple stay intact.

create or replace function public.admin_approve_reviewed_result(
  p_actor_user_id uuid,
  p_actor_email text,
  p_request_id uuid,
  p_user_id uuid,
  p_course_slug text,
  p_expected_revision bigint,
  p_expected_attempt jsonb,
  p_correction jsonb,
  p_reason text,
  p_preview_fingerprint text
) returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_actor_role text;
  v_request public.certification_educator_requests%rowtype;
  v_latest public.certification_attempts%rowtype;
  v_saved public.certification_educator_reviews%rowtype;
  v_existing public.certification_result_corrections%rowtype;
  v_original jsonb;
  v_before jsonb;
  v_after jsonb;
  v_case jsonb;
  v_domain jsonb;
  v_field text;
  v_case_id text;
  v_session_at timestamptz;
  v_old_sum numeric := 0;
  v_new_sum numeric := 0;
  v_new_sum_double double precision := 0;
  v_case_index integer := 0;
  v_old_case numeric;
  v_new_case numeric;
  v_id uuid;
  v_approved_at timestamptz := now();
  v_epsilon constant numeric := 0.000000001;
begin
  select role into v_actor_role from public.admin_users
    where user_id = p_actor_user_id and active = true and role in ('owner', 'admin');
  if v_actor_role is null then raise sqlstate 'PT403' using message = 'Owner or admin access required.'; end if;
  if p_course_slug is distinct from 'headspa-mastery' or p_expected_revision is null or p_expected_revision < 1
    or p_reason is null or length(btrim(p_reason)) not between 1 and 4000
    or p_preview_fingerprint is null or p_preview_fingerprint !~ '^sha256:[a-f0-9]{64}$'
    or jsonb_typeof(p_expected_attempt) is distinct from 'object'
    or jsonb_typeof(p_correction) is distinct from 'object' then
    raise sqlstate 'PT400' using message = 'Invalid reviewed-result approval.';
  end if;

  -- Same request -> attempt -> review lock order as notes/Attempt 4. A
  -- correction and authorization cannot both win for the same request.
  select * into v_request from public.certification_educator_requests
    where id = p_request_id and user_id = p_user_id and course_slug = p_course_slug for update;
  if not found then raise sqlstate 'PT404' using message = 'Educator request not found.'; end if;

  -- A committed approval whose response was lost is replayable without
  -- another mutation or audit event. A changed approval is never a no-op.
  select * into v_existing from public.certification_result_corrections where request_id = p_request_id;
  if found then
    if v_existing.user_id is distinct from p_user_id or v_existing.course_slug is distinct from p_course_slug
      or v_existing.attempt_id is distinct from v_request.attempt_id
      or v_existing.review_revision is distinct from p_expected_revision
      or v_existing.preview_fingerprint is distinct from p_preview_fingerprint
      or v_existing.original_attempt is distinct from p_expected_attempt
      or v_existing.corrected_result is distinct from p_correction
      or v_existing.reason is distinct from btrim(p_reason) then
      raise sqlstate 'PT409' using message = 'This request already has a different approved correction. Reload the review.';
    end if;
    select * into v_latest from public.certification_attempts
      where id = v_existing.attempt_id and user_id = p_user_id and course_slug = p_course_slug for update;
    if not found or v_latest.certification_decision is distinct from 'pass'
      or v_latest.result_correction_id is distinct from v_existing.id
      or v_latest.result_correction_policy is distinct from v_existing.policy
      or v_latest.result_corrected_at is distinct from v_existing.approved_at
      or v_latest.decision_at is distinct from v_existing.approved_at
      or v_latest.knowledge_score is distinct from (v_existing.corrected_result->'correctedScores'->>'knowledge')::numeric
      or v_latest.applied_cases_score is distinct from (v_existing.corrected_result->'correctedScores'->>'applied')::numeric
      or v_latest.interview_score is distinct from (v_existing.corrected_result->'correctedScores'->>'interview')::numeric
      or v_latest.overall_score is distinct from (v_existing.corrected_result->'correctedScores'->>'overall')::numeric
      or exists (select 1 from public.certification_educator_requests r
        where r.user_id = p_user_id and r.course_slug = p_course_slug and r.attempt_id = v_existing.attempt_id
          and r.attempt4_authorized)
      or (to_jsonb(v_latest) - array['applied_cases_score','overall_score','certification_decision','decision_at','updated_at',
          'result_correction_id','result_correction_policy','result_corrected_at'])
        is distinct from (v_existing.original_attempt - array['applied_cases_score','overall_score','certification_decision','decision_at','updated_at',
          'result_correction_id','result_correction_policy','result_corrected_at']) then
      raise sqlstate 'PT409' using message = 'The current result no longer matches its approved correction. Review the record before continuing.';
    end if;
    return jsonb_build_object('correctionId',v_existing.id,'alreadyApproved',true,
      'revision',v_existing.review_revision+1,'approved',true);
  end if;
  if v_request.attempt4_authorized then
    raise sqlstate 'PT409' using message = 'Attempt four is already authorized; a result correction cannot replace it.';
  end if;

  select * into v_latest from public.certification_attempts
    where user_id = p_user_id and course_slug = p_course_slug
    order by attempt_number desc limit 1 for update;
  if not found or v_latest.id is distinct from v_request.attempt_id or v_latest.attempt_number <> 3
    or v_latest.status is distinct from 'scored' or v_latest.certification_decision is distinct from 'not_yet_passed'
    or v_latest.assessment_version is distinct from 'headspa-fe-assessment-v1'
    or v_latest.standard_version is distinct from 'aimt-certification-standard-v1'
    or v_latest.bank_version is distinct from 'headspa-fe-bank-v1-2026-08-26'
    or v_latest.result_correction_id is not null or v_latest.result_correction_policy is not null or v_latest.result_corrected_at is not null
    or exists (select 1 from public.certification_attempts where user_id = p_user_id and course_slug = p_course_slug and certification_decision = 'pass')
    or exists (select 1 from public.certification_result_corrections where attempt_id = v_latest.id) then
    raise sqlstate 'PT409' using message = 'A latest scored unsuccessful V1 third attempt without another authorization or correction is required.';
  end if;
  -- Legacy request creation can leave more than one request for an attempt.
  -- Every authorization also takes this attempt lock, so check all matching
  -- requests AFTER acquiring it; locking sibling requests would add a cycle.
  if exists (select 1 from public.certification_educator_requests r
    where r.user_id = p_user_id and r.course_slug = p_course_slug and r.attempt_id = v_latest.id
      and r.attempt4_authorized) then
    raise sqlstate 'PT409' using message = 'Attempt four is already authorized for this assessment; a correction cannot replace it.';
  end if;
  v_original := to_jsonb(v_latest);
  if v_original is distinct from p_expected_attempt then
    raise sqlstate 'PT409' using message = 'The assessment record changed. Reload and review the new calculation.';
  end if;

  select * into v_saved from public.certification_educator_reviews where request_id = p_request_id for update;
  if not found or v_saved.user_id is distinct from p_user_id or v_saved.course_slug is distinct from p_course_slug
    or v_saved.attempt_id is distinct from v_latest.id or v_saved.revision is distinct from p_expected_revision then
    raise sqlstate 'PT409' using message = 'The saved review changed. Reload before approval.';
  end if;
  if v_saved.review->>'schemaVersion' is distinct from 'aimt-educator-review-v1'
    or v_saved.review->>'decision' is distinct from 'ready_for_result_correction'
    or v_saved.review->'sessionCompleted' is distinct from 'true'::jsonb
    or jsonb_typeof(v_saved.review->'sessionAt') is distinct from 'string'
    or coalesce(v_saved.review->>'sessionAt','') = '' then
    raise sqlstate 'PT409' using message = 'Save the completed session and result-correction decision before approval.';
  end if;
  foreach v_field in array array['independentDemonstration','teaching','reviewPlan'] loop
    if jsonb_typeof(v_saved.review->v_field) is distinct from 'string'
      or length(btrim(v_saved.review->>v_field)) not between 1 and 8000 then
      raise sqlstate 'PT409' using message = 'Saved independent demonstration, teaching and review notes are required.';
    end if;
  end loop;
  begin
    v_session_at := (v_saved.review->>'sessionAt')::timestamptz;
  exception when invalid_datetime_format or datetime_field_overflow then
    raise sqlstate 'PT409' using message = 'The saved session date is invalid.';
  end;
  if not isfinite(v_session_at) or v_session_at > now() + interval '1 minute' then
    raise sqlstate 'PT409' using message = 'The session must have been completed before approval.';
  end if;

  if p_correction->>'policy' is distinct from 'headspa-v1-partial-credit-review-v1'
    or exists (select 1 from jsonb_object_keys(p_correction) k(key)
      where key not in ('policy','originalScores','correctedScores','cases','criticalDomains','gates'))
    or jsonb_typeof(p_correction->'originalScores') is distinct from 'object'
    or jsonb_typeof(p_correction->'correctedScores') is distinct from 'object'
    or jsonb_typeof(p_correction->'cases') is distinct from 'array'
    or jsonb_typeof(p_correction->'criticalDomains') is distinct from 'array'
    or jsonb_typeof(p_correction->'gates') is distinct from 'object' then
    raise sqlstate 'PT400' using message = 'Unsupported correction policy or result structure.';
  end if;
  v_before := p_correction->'originalScores';
  v_after := p_correction->'correctedScores';
  if exists (select 1 from jsonb_object_keys(v_before) k(key) where key not in ('knowledge','applied','interview','overall'))
    or exists (select 1 from jsonb_object_keys(v_after) k(key) where key not in ('knowledge','applied','interview','overall')) then
    raise sqlstate 'PT400' using message = 'Unexpected score fields.';
  end if;
  foreach v_field in array array['knowledge','applied','interview','overall'] loop
    if jsonb_typeof(v_before->v_field) is distinct from 'number' or jsonb_typeof(v_after->v_field) is distinct from 'number' then
      raise sqlstate 'PT400' using message = 'All scores must be finite numbers in range.';
    end if;
    if (v_before->>v_field)::numeric not between 0 and 1 or (v_after->>v_field)::numeric not between 0 and 1 then
      raise sqlstate 'PT400' using message = 'All scores must be finite numbers in range.';
    end if;
  end loop;
  if v_before is distinct from jsonb_build_object('knowledge',v_latest.knowledge_score,'applied',v_latest.applied_cases_score,
      'interview',v_latest.interview_score,'overall',v_latest.overall_score)
    or v_after->'knowledge' is distinct from v_before->'knowledge' or v_after->'interview' is distinct from v_before->'interview'
    or (v_after->>'applied')::numeric <= (v_before->>'applied')::numeric then
    raise sqlstate 'PT400' using message = 'The original scores and unchanged Knowledge and Interview scores must be preserved.';
  end if;
  if abs((v_before->>'overall')::numeric - ((v_before->>'knowledge')::numeric * 0.5 +
      (v_before->>'applied')::numeric * 0.3 + (v_before->>'interview')::numeric * 0.2)) > v_epsilon
    or abs((v_after->>'overall')::numeric - ((v_after->>'knowledge')::numeric * 0.5 +
      (v_after->>'applied')::numeric * 0.3 + (v_after->>'interview')::numeric * 0.2)) > v_epsilon then
    raise sqlstate 'PT400' using message = 'Weighted score calculation does not match the recorded standard.';
  end if;

  if jsonb_typeof(v_latest.part2_selected_ids) is distinct from 'array'
    or jsonb_typeof(v_latest.part2_case_state) is distinct from 'object' then
    raise sqlstate 'PT409' using message = 'The original case record is incomplete.';
  end if;
  if jsonb_array_length(v_latest.part2_selected_ids) <> 4 or jsonb_array_length(p_correction->'cases') <> 4
    or (select count(distinct value) from jsonb_array_elements(v_latest.part2_selected_ids)) <> 4
    or (select count(distinct value->>'id') from jsonb_array_elements(p_correction->'cases')) <> 4 then
    raise sqlstate 'PT400' using message = 'Exactly four original and corrected cases are required.';
  end if;
  for v_case in select value from jsonb_array_elements(p_correction->'cases') loop
    if jsonb_typeof(v_case) is distinct from 'object' then
      raise sqlstate 'PT400' using message = 'Invalid corrected case.';
    end if;
    v_case_id := v_case->>'id';
    if v_case_id is null or v_case_id !~ '^CASE-(0[1-9]|1[0-2])$' or not (v_latest.part2_selected_ids ? v_case_id)
      or v_case_id is distinct from v_latest.part2_selected_ids->>v_case_index
      or exists (select 1 from jsonb_object_keys(v_case) k(key) where key not in ('id','originalScore','correctedScore','writtenScorePreserved'))
      or v_case->'writtenScorePreserved' is distinct from 'true'::jsonb
      or jsonb_typeof(v_case->'originalScore') is distinct from 'number'
      or jsonb_typeof(v_case->'correctedScore') is distinct from 'number'
      or v_latest.part2_case_state->v_case_id->'submitted' is distinct from 'true'::jsonb
      or jsonb_typeof(v_latest.part2_case_state->v_case_id->'score') is distinct from 'number' then
      raise sqlstate 'PT400' using message = 'Every corrected case must preserve a submitted original case and its written score.';
    end if;
    v_old_case := (v_case->>'originalScore')::numeric;
    v_new_case := (v_case->>'correctedScore')::numeric;
    if v_old_case not between 0 and 1 or v_new_case not between 0 and 1 or v_new_case < v_old_case
      or v_old_case is distinct from (v_latest.part2_case_state->v_case_id->>'score')::numeric then
      raise sqlstate 'PT400' using message = 'Invalid original or corrected case score.';
    end if;
    v_old_sum := v_old_sum + v_old_case;
    v_new_sum := v_new_sum + v_new_case;
    -- Match the JS scorer's ordered IEEE-754 sum. Decimal numeric is used
    -- for range/coherence checks, never to move a floating-point pass line.
    v_new_sum_double := v_new_sum_double + (v_case->>'correctedScore')::double precision;
    v_case_index := v_case_index + 1;
  end loop;
  if abs(v_old_sum / 4 - (v_before->>'applied')::numeric) > v_epsilon
    or abs(v_new_sum / 4 - (v_after->>'applied')::numeric) > v_epsilon then
    raise sqlstate 'PT400' using message = 'Applied score must match the four case results.';
  end if;

  -- Preserve all original domain records, not an empty array whose every()
  -- result would be true. This policy cannot overturn an unsafe judgment.
  if jsonb_typeof(v_latest.critical_domain_results) is distinct from 'array' then
    raise sqlstate 'PT409' using message = 'The original critical-domain record is incomplete.';
  end if;
  if jsonb_array_length(v_latest.critical_domain_results) <> 4
    or (select count(distinct value->>'domainId') from jsonb_array_elements(v_latest.critical_domain_results)) <> 4
    or p_correction->'criticalDomains' is distinct from v_latest.critical_domain_results then
    raise sqlstate 'PT400' using message = 'All four original critical domains must be preserved and clear.';
  end if;
  for v_domain in select value from jsonb_array_elements(v_latest.critical_domain_results) loop
    if jsonb_typeof(v_domain) is distinct from 'object' or coalesce(v_domain->>'domainId','') not in ('D1','D2','D3','D4')
      or v_domain->'cleared' is distinct from 'true'::jsonb or v_domain->>'failureType' is not null
      or jsonb_typeof(v_domain->'triggeringEvidence') is distinct from 'array'
      or jsonb_typeof(v_domain->'evidenceCount') is distinct from 'number' then
      raise sqlstate 'PT400' using message = 'All four original critical domains must be preserved and clear.';
    end if;
    if jsonb_array_length(v_domain->'triggeringEvidence') <> 0 or (v_domain->>'evidenceCount')::numeric <= 0
      or trunc((v_domain->>'evidenceCount')::numeric) <> (v_domain->>'evidenceCount')::numeric then
      raise sqlstate 'PT400' using message = 'All four original critical domains must be preserved and clear.';
    end if;
  end loop;
  -- The only added deterministic unsafe choice in the approved V2 bank.
  if v_latest.part2_selected_ids ? 'CASE-08'
    and v_latest.part2_case_state->'CASE-08'->'responses'->'CASE-08-pA'->>'item3' = 'Acceptable variation' then
    raise sqlstate 'PT400' using message = 'The recorded CASE-08 selection fails the sanitation safety gate.';
  end if;
  if p_correction->'gates' is distinct from '{"knowledge":true,"appliedCases":true,"interview":true,"overall":true,"criticalDomains":true}'::jsonb
    or (v_after->>'knowledge')::double precision < 0.75::double precision
    or (v_after->>'applied')::double precision < 0.75::double precision
    or (v_after->>'interview')::double precision < 0.80::double precision
    or (v_after->>'overall')::double precision < 0.80::double precision
    or v_new_sum_double / 4::double precision < 0.75::double precision
    or ((v_after->>'knowledge')::double precision * 0.5::double precision + (v_new_sum_double / 4::double precision) * 0.3::double precision)
      + (v_after->>'interview')::double precision * 0.2::double precision < 0.80::double precision then
    raise sqlstate 'PT400' using message = 'Every certification requirement must be met; no gate can be waived.';
  end if;

  insert into public.certification_result_corrections(request_id,attempt_id,user_id,course_slug,policy,
      original_attempt,corrected_result,review_snapshot,review_revision,reason,approved_by,approved_at,preview_fingerprint)
    values(p_request_id,v_latest.id,p_user_id,p_course_slug,p_correction->>'policy',v_original,p_correction,
      to_jsonb(v_saved),v_saved.revision,btrim(p_reason),p_actor_user_id,v_approved_at,p_preview_fingerprint)
    returning id into v_id;
  update public.certification_attempts set applied_cases_score = (v_after->>'applied')::numeric,
      overall_score = (v_after->>'overall')::numeric, certification_decision = 'pass', decision_at = v_approved_at,
      result_correction_id = v_id, result_correction_policy = p_correction->>'policy', result_corrected_at = v_approved_at
    where id = v_latest.id;
  update public.certification_educator_requests set status = 'completed' where id = p_request_id;
  update public.certification_educator_reviews set revision = v_saved.revision + 1, updated_by = p_actor_user_id, updated_at = v_approved_at
    where request_id = p_request_id;
  -- Keep private evidence and rationale out of the support-readable feed.
  -- If this insert fails the ledger, canonical score and review all roll back.
  insert into public.admin_audit_log(actor_user_id,actor_email,actor_role,action,target_user_id,course_slug,details)
    values(p_actor_user_id,p_actor_email,v_actor_role,'approve_reviewed_certification_result',p_user_id,p_course_slug,
      jsonb_build_object('requestId',p_request_id,'attemptId',v_latest.id,'correctionId',v_id,
        'policy',p_correction->>'policy','previousRevision',v_saved.revision,'revision',v_saved.revision+1));
  return jsonb_build_object('correctionId',v_id,'alreadyApproved',false,'revision',v_saved.revision+1,'approved',true);
end;
$$;

revoke all on function public.admin_approve_reviewed_result(uuid,text,uuid,uuid,text,bigint,jsonb,jsonb,text,text) from public, anon, authenticated;
grant execute on function public.admin_approve_reviewed_result(uuid,text,uuid,uuid,text,bigint,jsonb,jsonb,text,text) to service_role;

-- The existing save function below gains only a fourth decision and the
-- same completed-session readiness checks for it. Attempt 4 still requires
-- its own saved ready_for_attempt4 decision and separate authorization.

create or replace function public.admin_save_educator_review(
  p_actor_user_id uuid,
  p_actor_email text,
  p_request_id uuid,
  p_user_id uuid,
  p_course_slug text,
  p_expected_revision bigint,
  p_action text,
  p_review jsonb
) returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_actor_role text;
  v_request public.certification_educator_requests%rowtype;
  v_latest public.certification_attempts%rowtype;
  v_saved public.certification_educator_reviews%rowtype;
  v_revision bigint := 0;
  v_field text;
  v_session_at timestamptz;
  v_action text;
begin
  select role into v_actor_role from public.admin_users
    where user_id = p_actor_user_id and active = true and role in ('owner', 'admin');
  if v_actor_role is null then raise sqlstate 'PT403' using message = 'Owner or admin access required.'; end if;
  if p_course_slug is distinct from 'headspa-mastery' or p_action not in ('save_review', 'authorize_attempt4')
    or p_expected_revision is null or p_expected_revision < 0 then
    raise sqlstate 'PT400' using message = 'Invalid educator action.';
  end if;

  -- Serializes all notes/authorization actions for this exact request. The
  -- client revision cannot silently overwrite another educator's work.
  select * into v_request from public.certification_educator_requests
    where id = p_request_id and user_id = p_user_id and course_slug = p_course_slug for update;
  if not found then raise sqlstate 'PT404' using message = 'Educator request not found.'; end if;
  if v_request.attempt4_authorized then raise sqlstate 'PT409' using message = 'Attempt four is already authorized; the reviewed record is preserved.'; end if;

  select * into v_latest from public.certification_attempts
    where user_id = p_user_id and course_slug = p_course_slug
    order by attempt_number desc limit 1 for update;
  if not found or v_latest.id is distinct from v_request.attempt_id or v_latest.attempt_number <> 3
    or v_latest.status is distinct from 'scored' or v_latest.certification_decision is distinct from 'not_yet_passed'
    or exists (select 1 from public.certification_attempts where user_id = p_user_id and course_slug = p_course_slug and certification_decision = 'pass') then
    raise sqlstate 'PT409' using message = 'A latest scored unsuccessful third attempt is required.';
  end if;

  select * into v_saved from public.certification_educator_reviews where request_id = p_request_id for update;
  if found then
    if v_saved.user_id is distinct from p_user_id or v_saved.course_slug is distinct from p_course_slug or v_saved.attempt_id is distinct from v_request.attempt_id then
      raise sqlstate 'PT409' using message = 'Review identity does not match the educator request.';
    end if;
    v_revision := v_saved.revision;
  end if;
  if v_revision <> p_expected_revision then raise sqlstate 'PT409' using message = 'Review revision changed; reload before saving.'; end if;

  if p_action = 'save_review' then
    if p_review is null or jsonb_typeof(p_review) <> 'object'
      or p_review->>'schemaVersion' is distinct from 'aimt-educator-review-v1'
      or jsonb_typeof(p_review->'sessionCompleted') is distinct from 'boolean'
      or coalesce(p_review->>'decision', '') not in ('review_in_progress', 'further_review', 'ready_for_attempt4', 'ready_for_result_correction')
      or exists (select 1 from jsonb_object_keys(p_review) as k(key) where key not in ('schemaVersion','sessionCompleted','sessionAt','independentDemonstration','gaps','teaching','reviewPlan','decision')) then
      raise sqlstate 'PT400' using message = 'Invalid structured educator review.';
    end if;
    foreach v_field in array array['independentDemonstration','gaps','teaching','reviewPlan'] loop
      if jsonb_typeof(p_review->v_field) is distinct from 'string' or length(p_review->>v_field) > 8000 then
        raise sqlstate 'PT400' using message = 'Review fields must be text of at most 8,000 characters.';
      end if;
    end loop;
    if coalesce(p_review->>'sessionAt', '') <> '' then
      begin
        v_session_at := (p_review->>'sessionAt')::timestamptz;
      exception when invalid_datetime_format or datetime_field_overflow then
        raise sqlstate 'PT400' using message = 'Invalid session date.';
      end;
      if not isfinite(v_session_at) or v_session_at > now() + interval '1 minute' then
        raise sqlstate 'PT400' using message = 'The session date must describe a completed session.';
      end if;
    end if;
    if (p_review->>'sessionCompleted')::boolean and v_session_at is null then
      raise sqlstate 'PT400' using message = 'A completed session needs its date and time.';
    end if;
    if p_review->>'decision' in ('ready_for_attempt4', 'ready_for_result_correction') and (
      not (p_review->>'sessionCompleted')::boolean or v_session_at is null
      or length(btrim(p_review->>'independentDemonstration')) = 0
      or length(btrim(p_review->>'teaching')) = 0 or length(btrim(p_review->>'reviewPlan')) = 0
    ) then raise sqlstate 'PT400' using message = 'Complete the session and readiness evidence before marking ready.'; end if;

    insert into public.certification_educator_reviews(request_id,user_id,course_slug,attempt_id,review,revision,updated_by,updated_at)
      values(p_request_id,p_user_id,p_course_slug,v_request.attempt_id,p_review,v_revision+1,p_actor_user_id,now())
      on conflict(request_id) do update set review = excluded.review, revision = excluded.revision,
        updated_by = excluded.updated_by, updated_at = excluded.updated_at;
    -- Status records session completion only. Saving never unlocks a retake.
    if (p_review->>'sessionCompleted')::boolean then
      update public.certification_educator_requests set status = 'completed' where id = p_request_id;
    end if;
    v_action := 'save_educator_review';
  else
    if v_revision = 0 or p_review is not null then raise sqlstate 'PT400' using message = 'Save the completed review before authorization.'; end if;
    if v_saved.review->>'decision' is distinct from 'ready_for_attempt4'
      or v_saved.review->>'sessionCompleted' is distinct from 'true'
      or coalesce(v_saved.review->>'sessionAt','') = ''
      or length(btrim(coalesce(v_saved.review->>'independentDemonstration',''))) = 0
      or length(btrim(coalesce(v_saved.review->>'teaching',''))) = 0
      or length(btrim(coalesce(v_saved.review->>'reviewPlan',''))) = 0 then
      raise sqlstate 'PT409' using message = 'A completed session and saved readiness decision are required.';
    end if;
    -- Preserve the existing critical-domain remediation gate. Ordinary
    -- review assignments are confirmed by the educator, not auto-completed.
    if exists (
      select 1 from public.certification_attempts a
      cross join lateral jsonb_array_elements(a.critical_domain_results) d
      where a.user_id = p_user_id and a.course_slug = p_course_slug
        and d->>'cleared' = 'false'
        and not exists (select 1 from public.certification_remediation_assignments r
          where r.user_id = p_user_id and r.course_slug = p_course_slug
            and r.critical_domain = d->>'domainId' and r.required_before_next_attempt and r.completed)
    ) then raise sqlstate 'PT409' using message = 'Complete the required critical-domain review before authorization.'; end if;

    update public.certification_educator_requests set status = 'completed', attempt4_authorized = true,
      authorized_by = p_actor_user_id::text, authorized_at = now() where id = p_request_id;
    update public.certification_educator_reviews set revision = v_revision+1, updated_by = p_actor_user_id, updated_at = now()
      where request_id = p_request_id;
    v_action := 'authorize_certification_attempt4';
  end if;

  -- Do not place private notes, answers or examples in the support-readable
  -- audit feed. An audit insertion failure rolls back the entire action.
  insert into public.admin_audit_log(actor_user_id,actor_email,actor_role,action,target_user_id,course_slug,details)
    values(p_actor_user_id,p_actor_email,v_actor_role,v_action,p_user_id,p_course_slug,
      jsonb_build_object('requestId',p_request_id,'attemptId',v_request.attempt_id,'previousRevision',v_revision,'revision',v_revision+1));
  return jsonb_build_object('requestId',p_request_id,'revision',v_revision+1,'authorized',p_action = 'authorize_attempt4');
end;
$$;

revoke all on function public.admin_save_educator_review(uuid,text,uuid,uuid,text,bigint,text,jsonb) from public, anon, authenticated;
grant execute on function public.admin_save_educator_review(uuid,text,uuid,uuid,text,bigint,text,jsonb) to service_role;
