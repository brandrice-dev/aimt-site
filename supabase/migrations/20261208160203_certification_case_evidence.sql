-- Private case evaluation evidence. Apply before deploying submit-case.js.
-- No historical attempts are rewritten or regraded. Learners can SELECT
-- their own certification_attempts, so rubric reasons belong only here.

create table if not exists public.certification_case_evaluations (
  attempt_id uuid not null references public.certification_attempts(id) on delete cascade,
  case_id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  course_slug text not null,
  assessment_version text not null,
  standard_version text not null,
  bank_version text not null,
  case_version text not null check (length(case_version) > 0),
  evaluator_version text not null check (length(evaluator_version) > 0),
  rubric_fingerprint text not null check (rubric_fingerprint ~ '^sha256:[0-9a-f]{64}$'),
  response_fingerprint text not null check (response_fingerprint ~ '^sha256:[0-9a-f]{64}$'),
  case_score numeric not null check (case_score >= 0 and case_score <= 1),
  part_results jsonb not null check (jsonb_typeof(part_results) = 'array' and jsonb_array_length(part_results) > 0),
  created_at timestamptz not null default now(),
  primary key (attempt_id, case_id)
);

create index if not exists certification_case_evaluations_user_course_idx
  on public.certification_case_evaluations(user_id, course_slug, attempt_id);

alter table public.certification_case_evaluations enable row level security;
revoke all on table public.certification_case_evaluations from public, anon, authenticated, service_role;
grant select, insert on table public.certification_case_evaluations to service_role;
-- Intentionally no learner RLS policies. Existing rows are append-only.

create or replace function public.certification_save_case_draft(
  p_attempt_id uuid, p_user_id uuid, p_case_id text, p_responses jsonb
) returns jsonb
language plpgsql security invoker set search_path = public, pg_temp as $$
declare
  v_attempt public.certification_attempts%rowtype;
  v_entry jsonb;
begin
  if current_user <> 'service_role' then raise exception 'service role required' using errcode = '42501'; end if;
  if jsonb_typeof(p_responses) is distinct from 'object' then raise exception 'invalid draft' using errcode = '22023'; end if;
  select * into v_attempt from public.certification_attempts
    where id = p_attempt_id and user_id = p_user_id for update;
  if not found then return jsonb_build_object('saved', false, 'reason', 'not_found'); end if;
  if v_attempt.status <> 'part1_locked' then return jsonb_build_object('saved', false, 'reason', 'part_not_active'); end if;
  if not (v_attempt.part2_selected_ids ? p_case_id) then return jsonb_build_object('saved', false, 'reason', 'unknown_case'); end if;
  v_entry := coalesce(v_attempt.part2_case_state -> p_case_id, '{}'::jsonb);
  if v_entry ->> 'submitted' = 'true' then return jsonb_build_object('saved', false, 'reason', 'case_locked'); end if;
  if v_entry ->> 'evalInFlightAt' is not null then return jsonb_build_object('saved', false, 'reason', 'case_evaluating'); end if;
  v_entry := v_entry || jsonb_build_object('submitted', false,
    'responses', coalesce(v_entry -> 'responses', '{}'::jsonb) || p_responses);
  update public.certification_attempts
    set part2_case_state = jsonb_set(part2_case_state, array[p_case_id], v_entry, true)
    where id = p_attempt_id;
  return jsonb_build_object('saved', true);
end;
$$;

-- Claim and release merge one case under a row lock. Whole-map PATCHes can
-- erase a sibling case that completed while this provider call was in flight.
-- The API checks the existing 20-second stale-lock window before this CAS;
-- PostgreSQL compares the exact observed token and preserves sibling state.
create or replace function public.certification_claim_case_evaluation(
  p_attempt_id uuid, p_user_id uuid, p_case_id text,
  p_previous_lock text, p_lock_token text, p_responses jsonb
) returns jsonb
language plpgsql security invoker set search_path = public, pg_temp as $$
declare
  v_attempt public.certification_attempts%rowtype;
  v_entry jsonb;
  v_responses jsonb;
begin
  if current_user <> 'service_role' then raise exception 'service role required' using errcode = '42501'; end if;
  if p_lock_token is null or length(p_lock_token) = 0 or jsonb_typeof(p_responses) is distinct from 'object' then
    raise exception 'invalid case claim' using errcode = '22023';
  end if;
  select * into v_attempt from public.certification_attempts
    where id = p_attempt_id and user_id = p_user_id for update;
  if not found then return jsonb_build_object('ok', false, 'code', 'not_found'); end if;
  if not (v_attempt.part2_selected_ids ? p_case_id) then
    return jsonb_build_object('ok', false, 'code', 'unknown_case');
  end if;
  v_entry := coalesce(v_attempt.part2_case_state -> p_case_id, '{}'::jsonb);
  if v_entry ->> 'submitted' = 'true' then
    return jsonb_build_object('ok', true, 'alreadySubmitted', true, 'caseScore', v_entry -> 'score',
      'part2Complete', v_attempt.status <> 'part1_locked');
  end if;
  if v_attempt.status <> 'part1_locked' then return jsonb_build_object('ok', false, 'code', 'inactive'); end if;
  if (v_entry ->> 'evalInFlightAt') is distinct from p_previous_lock then
    return jsonb_build_object('ok', false, 'code', 'lock_conflict');
  end if;
  v_responses := coalesce(v_entry -> 'responses', '{}'::jsonb) || p_responses;
  v_entry := v_entry || jsonb_build_object('submitted', false, 'responses', v_responses, 'evalInFlightAt', p_lock_token);
  update public.certification_attempts
    set part2_case_state = jsonb_set(part2_case_state, array[p_case_id], v_entry, true)
    where id = p_attempt_id;
  return jsonb_build_object('ok', true, 'alreadySubmitted', false, 'responses', v_responses);
end;
$$;

create or replace function public.certification_release_case_evaluation(
  p_attempt_id uuid, p_user_id uuid, p_case_id text, p_lock_token text
) returns jsonb
language plpgsql security invoker set search_path = public, pg_temp as $$
declare
  v_attempt public.certification_attempts%rowtype;
  v_entry jsonb;
begin
  if current_user <> 'service_role' then raise exception 'service role required' using errcode = '42501'; end if;
  select * into v_attempt from public.certification_attempts
    where id = p_attempt_id and user_id = p_user_id for update;
  if not found then return jsonb_build_object('ok', false, 'code', 'not_found'); end if;
  v_entry := v_attempt.part2_case_state -> p_case_id;
  if v_entry is null or v_entry ->> 'submitted' = 'true' or p_lock_token is null
     or (v_entry ->> 'evalInFlightAt') is distinct from p_lock_token then
    return jsonb_build_object('ok', false, 'code', 'lock_conflict');
  end if;
  update public.certification_attempts set part2_case_state = jsonb_set(part2_case_state,
    array[p_case_id], v_entry || jsonb_build_object('evalInFlightAt', null), true)
    where id = p_attempt_id;
  return jsonb_build_object('ok', true);
end;
$$;

-- Score, private evidence, and component advancement commit together.
-- SECURITY INVOKER + service-only EXECUTE grants preserve the existing
-- server-authoritative write boundary; no browser-callable elevated RPC.
create or replace function public.certification_finalize_case_evaluation(
  p_attempt_id uuid, p_user_id uuid, p_case_id text, p_lock_token text,
  p_case_score numeric, p_evidence_points jsonb, p_last_graded_with jsonb,
  p_evaluation jsonb
) returns jsonb
language plpgsql security invoker set search_path = public, pg_temp as $$
declare
  v_attempt public.certification_attempts%rowtype;
  v_entry jsonb;
  v_state jsonb;
  v_selected_id text;
  v_all_submitted boolean := true;
  v_score_sum double precision := 0;
  v_selected_count integer := 0;
  v_component numeric;
begin
  if current_user <> 'service_role' then raise exception 'service role required' using errcode = '42501'; end if;
  select * into v_attempt from public.certification_attempts
    where id = p_attempt_id and user_id = p_user_id for update;
  if not found then return jsonb_build_object('ok', false, 'code', 'not_found'); end if;
  if not (v_attempt.part2_selected_ids ? p_case_id) then
    return jsonb_build_object('ok', false, 'code', 'unknown_case');
  end if;
  v_entry := coalesce(v_attempt.part2_case_state -> p_case_id, '{}'::jsonb);
  if v_entry ->> 'submitted' = 'true' then
    return jsonb_build_object('ok', true, 'alreadySubmitted', true, 'caseScore', v_entry -> 'score',
      'part2Complete', v_attempt.status <> 'part1_locked');
  end if;
  if v_attempt.status <> 'part1_locked' then return jsonb_build_object('ok', false, 'code', 'inactive'); end if;
  if p_lock_token is null or (v_entry ->> 'evalInFlightAt') is distinct from p_lock_token then
    return jsonb_build_object('ok', false, 'code', 'lock_conflict');
  end if;
  if p_case_score is null or p_case_score < 0 or p_case_score > 1
    or jsonb_typeof(p_evidence_points) is distinct from 'array'
    or jsonb_typeof(p_evaluation) is distinct from 'object'
    or not (p_evaluation ?& array['case_version', 'evaluator_version', 'rubric_fingerprint', 'response_fingerprint', 'part_results']) then
    raise exception 'invalid case evidence' using errcode = '22023';
  end if;

  insert into public.certification_case_evaluations (
    attempt_id, case_id, user_id, course_slug, assessment_version, standard_version, bank_version,
    case_version, evaluator_version, rubric_fingerprint, response_fingerprint, case_score, part_results
  ) values (
    v_attempt.id, p_case_id, v_attempt.user_id, v_attempt.course_slug,
    v_attempt.assessment_version, v_attempt.standard_version, v_attempt.bank_version,
    p_evaluation ->> 'case_version', p_evaluation ->> 'evaluator_version',
    p_evaluation ->> 'rubric_fingerprint', p_evaluation ->> 'response_fingerprint',
    p_case_score, p_evaluation -> 'part_results'
  );

  -- Only non-private metadata belongs in the learner-readable attempt.
  v_entry := v_entry || jsonb_build_object(
    'submitted', true, 'score', p_case_score, 'evidencePoints', p_evidence_points,
    'submittedAt', now(), 'lastGradedWith', p_last_graded_with, 'evalInFlightAt', null,
    'evaluationVersion', p_evaluation ->> 'evaluator_version',
    'rubricFingerprint', p_evaluation ->> 'rubric_fingerprint'
  );
  v_state := jsonb_set(v_attempt.part2_case_state, array[p_case_id], v_entry, true);
  -- Match computeAppliedCasesComponent: ordered float64 sum / selected count.
  -- The JSON round trip preserves float64's shortest round-trip value rather
  -- than PostgreSQL's legacy float-to-numeric significant-digit rounding.
  for v_selected_id in select jsonb_array_elements_text(v_attempt.part2_selected_ids) loop
    v_selected_count := v_selected_count + 1;
    if coalesce(v_state -> v_selected_id ->> 'submitted', 'false') <> 'true' then
      v_all_submitted := false;
    else
      v_score_sum := v_score_sum + (v_state -> v_selected_id ->> 'score')::double precision;
    end if;
  end loop;
  if v_all_submitted and v_selected_count > 0 then
    v_component := (to_jsonb(v_score_sum / v_selected_count)::text)::numeric;
  else
    v_all_submitted := false;
  end if;
  update public.certification_attempts set
    part2_case_state = v_state,
    status = case when v_all_submitted then 'part2_locked' else status end,
    part2_submitted_at = case when v_all_submitted then now() else part2_submitted_at end,
    applied_cases_score = case when v_all_submitted then v_component else applied_cases_score end
    where id = p_attempt_id;
  return jsonb_build_object('ok', true, 'alreadySubmitted', false, 'caseScore', p_case_score, 'part2Complete', v_all_submitted);
end;
$$;

revoke all on function public.certification_save_case_draft(uuid, uuid, text, jsonb) from public, anon, authenticated;
revoke all on function public.certification_claim_case_evaluation(uuid, uuid, text, text, text, jsonb) from public, anon, authenticated;
revoke all on function public.certification_release_case_evaluation(uuid, uuid, text, text) from public, anon, authenticated;
revoke all on function public.certification_finalize_case_evaluation(uuid, uuid, text, text, numeric, jsonb, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.certification_save_case_draft(uuid, uuid, text, jsonb) to service_role;
grant execute on function public.certification_claim_case_evaluation(uuid, uuid, text, text, text, jsonb) to service_role;
grant execute on function public.certification_release_case_evaluation(uuid, uuid, text, text) to service_role;
grant execute on function public.certification_finalize_case_evaluation(uuid, uuid, text, text, numeric, jsonb, jsonb, jsonb) to service_role;
