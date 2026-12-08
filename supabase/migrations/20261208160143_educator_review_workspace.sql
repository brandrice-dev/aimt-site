-- Private educator review workspace. Additive; apply only through the
-- authorized database rollout. This migration contains no student records,
-- answer examples, score changes, or live authorizations.
--
-- IMPORTANT: certification_educator_requests.educator_notes is readable by
-- the student through its SELECT-own policy. Internal notes belong here.

create table if not exists public.certification_educator_reviews (
  request_id uuid primary key references public.certification_educator_requests(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  course_slug text not null,
  attempt_id uuid not null references public.certification_attempts(id) on delete cascade,
  review jsonb not null default '{}'::jsonb,
  revision bigint not null default 1 check (revision > 0),
  updated_by uuid not null references auth.users(id),
  updated_at timestamptz not null default now(),
  constraint educator_review_object check (jsonb_typeof(review) = 'object')
);

alter table public.certification_educator_reviews enable row level security;
revoke all on public.certification_educator_reviews from public, anon, authenticated, service_role;
grant select, insert, update on public.certification_educator_reviews to service_role;
-- No client policies. A signed-in student cannot read internal notes.

create table if not exists public.certification_educator_references (
  course_slug text not null,
  assessment_version text not null,
  standard_version text not null,
  bank_version text not null,
  item_id text not null,
  part_id text not null default '',
  reference_version text not null,
  example_answer text not null check (length(example_answer) between 1 and 20000),
  source_ref text not null check (length(source_ref) between 1 and 2000),
  reviewed_by uuid not null references auth.users(id),
  reviewed_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (course_slug, assessment_version, standard_version, bank_version, item_id, part_id, reference_version)
);

alter table public.certification_educator_references enable row level security;
revoke all on public.certification_educator_references from public, anon, authenticated, service_role;
grant select, insert on public.certification_educator_references to service_role;
-- Each reference version is immutable. A corrected example gets a new
-- reference_version through the bounded, explicitly confirmed import.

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
      or coalesce(p_review->>'decision', '') not in ('review_in_progress', 'further_review', 'ready_for_attempt4')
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
    if p_review->>'decision' = 'ready_for_attempt4' and (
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

create or replace function public.admin_import_educator_references(
  p_actor_user_id uuid, p_actor_email text, p_entries jsonb
) returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_actor_role text;
  v_entry jsonb;
  v_existing public.certification_educator_references%rowtype;
  v_inserted integer := 0;
  v_count integer;
  v_metadata jsonb := '[]'::jsonb;
begin
  select role into v_actor_role from public.admin_users
    where user_id = p_actor_user_id and active = true and role in ('owner','admin');
  if v_actor_role is null then raise sqlstate 'PT403' using message = 'Owner or admin access required.'; end if;
  if jsonb_typeof(p_entries) is distinct from 'array' or jsonb_array_length(p_entries) not between 1 and 20 then
    raise sqlstate 'PT400' using message = 'Import between 1 and 20 reviewed educator examples.';
  end if;
  if exists(select 1 from jsonb_array_elements(p_entries) e group by e->>'course_slug',e->>'assessment_version',e->>'standard_version',e->>'bank_version',e->>'item_id',e->>'part_id' having count(*) > 1) then
    raise sqlstate 'PT400' using message = 'Duplicate reference item in one import.';
  end if;
  for v_entry in select value from jsonb_array_elements(p_entries) loop
    if jsonb_typeof(v_entry) <> 'object' or v_entry->>'course_slug' is distinct from 'headspa-mastery'
      or length(coalesce(v_entry->>'assessment_version','')) not between 1 and 120
      or length(coalesce(v_entry->>'standard_version','')) not between 1 and 120
      or length(coalesce(v_entry->>'bank_version','')) not between 1 and 120
      or length(coalesce(v_entry->>'item_id','')) not between 1 and 120
      or length(coalesce(v_entry->>'part_id','')) > 120
      or coalesce(v_entry->>'reference_version','') !~ '^[a-zA-Z0-9][a-zA-Z0-9._-]{0,99}$'
      or jsonb_typeof(v_entry->'example_answer') is distinct from 'string'
      or length(btrim(v_entry->>'example_answer')) not between 1 and 20000
      or jsonb_typeof(v_entry->'source_ref') is distinct from 'string'
      or length(btrim(v_entry->>'source_ref')) not between 1 and 2000 then
      raise sqlstate 'PT400' using message = 'Invalid reference example.';
    end if;
    insert into public.certification_educator_references(course_slug,assessment_version,standard_version,bank_version,item_id,part_id,reference_version,example_answer,source_ref,reviewed_by)
      values(v_entry->>'course_slug',v_entry->>'assessment_version',v_entry->>'standard_version',v_entry->>'bank_version',v_entry->>'item_id',coalesce(v_entry->>'part_id',''),v_entry->>'reference_version',v_entry->>'example_answer',v_entry->>'source_ref',p_actor_user_id)
      on conflict do nothing;
    get diagnostics v_count = row_count;
    if v_count = 0 then
      select * into v_existing from public.certification_educator_references
        where course_slug = v_entry->>'course_slug' and assessment_version = v_entry->>'assessment_version'
          and standard_version = v_entry->>'standard_version' and bank_version = v_entry->>'bank_version'
          and item_id = v_entry->>'item_id' and part_id = coalesce(v_entry->>'part_id','') and reference_version = v_entry->>'reference_version';
      if v_existing.example_answer is distinct from v_entry->>'example_answer' or v_existing.source_ref is distinct from v_entry->>'source_ref' then
        raise sqlstate 'PT409' using message = 'Reference versions are immutable. Use a new reference version for a correction.';
      end if;
    else
      v_inserted := v_inserted + 1;
      v_metadata := v_metadata || jsonb_build_array(jsonb_build_object('itemId',v_entry->>'item_id','partId',v_entry->>'part_id','referenceVersion',v_entry->>'reference_version','bankVersion',v_entry->>'bank_version'));
    end if;
  end loop;
  if v_inserted > 0 then
    insert into public.admin_audit_log(actor_user_id,actor_email,actor_role,action,course_slug,details)
      values(p_actor_user_id,p_actor_email,v_actor_role,'import_educator_references','headspa-mastery',jsonb_build_object('inserted',v_inserted,'references',v_metadata));
  end if;
  return jsonb_build_object('inserted',v_inserted,'unchanged',jsonb_array_length(p_entries)-v_inserted);
end;
$$;

revoke all on function public.admin_import_educator_references(uuid,text,jsonb) from public, anon, authenticated;
grant execute on function public.admin_import_educator_references(uuid,text,jsonb) to service_role;
