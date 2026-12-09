-- Free-course contact receipts and requested return emails only. No paid access,
-- assessment/progress storage, nurture sequence, automatic retry or backfill.
-- Additive extension of the existing private free-tool contact inbox.
alter table public.free_tool_leads drop constraint free_tool_leads_tool_check;
alter table public.free_tool_leads add constraint free_tool_leads_tool_check
  check (tool in ('service-cost', 'first-service-blueprint', 'glp1-hair-shift', 'head-spa-launch-accelerator'));

create table public.free_course_access_grants (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.free_tool_leads(id) on delete cascade,
  course text not null check (course in ('glp1-hair-shift', 'head-spa-launch-accelerator')),
  token_hash text not null unique check (token_hash ~ '^[a-f0-9]{64}$'),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '90 days'),
  revoked_at timestamptz,
  check (expires_at > created_at)
);
create index free_course_access_lead_idx on public.free_course_access_grants (lead_id, course);

create table public.free_course_email_config (
  singleton boolean primary key default true check (singleton),
  enabled boolean not null default false,
  max_daily_emails integer not null default 0 check (max_daily_emails >= 0),
  max_total_emails bigint not null default 0 check (max_total_emails >= 0),
  reserved_utc_date date not null default ((now() at time zone 'UTC')::date),
  daily_reserved integer not null default 0 check (daily_reserved >= 0),
  total_reserved bigint not null default 0 check (total_reserved >= 0),
  updated_at timestamptz not null default now()
);
insert into public.free_course_email_config (singleton) values (true);

create table public.free_course_email_sends (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.free_tool_leads(id) on delete cascade,
  course text not null check (course in ('glp1-hair-shift', 'head-spa-launch-accelerator')),
  grant_id uuid not null references public.free_course_access_grants(id) on delete cascade,
  resend_window timestamptz not null,
  reserved_at timestamptz not null default now(),
  status text not null default 'reserved' check (status in ('reserved', 'sent', 'failed', 'uncertain')),
  provider_id uuid,
  completed_at timestamptz,
  unique (lead_id, course, resend_window),
  check (status <> 'sent' or provider_id is not null)
);
create index free_course_email_lead_idx on public.free_course_email_sends (lead_id, course, reserved_at desc);

alter table public.free_course_access_grants enable row level security;
alter table public.free_course_email_config enable row level security;
alter table public.free_course_email_sends enable row level security;
revoke all on table public.free_course_access_grants, public.free_course_email_config, public.free_course_email_sends from public, anon, authenticated;
grant select, insert, update, delete on table public.free_course_access_grants, public.free_course_email_config, public.free_course_email_sends to service_role;

-- Serializing on the singleton row makes both budgets and the per-lead window
-- atomic across workers. All reservations consume budget, including failures.
-- Counters survive ledger cleanup, so deleting a contact does not refill caps.
create function public.claim_free_course_return_email(p_lead_id uuid, p_course text, p_grant_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_config public.free_course_email_config%rowtype;
  v_now timestamptz;
  v_day date;
  v_daily integer;
  v_send_id uuid;
begin
  select * into v_config from public.free_course_email_config where singleton = true for update;
  if not found then return jsonb_build_object('status', 'not_configured'); end if;
  v_now := clock_timestamp();
  v_day := (v_now at time zone 'UTC')::date;
  if not v_config.enabled then return jsonb_build_object('status', 'disabled'); end if;
  if p_course not in ('glp1-hair-shift', 'head-spa-launch-accelerator') then
    return jsonb_build_object('status', 'not_configured');
  end if;
  if not exists (
    select 1 from public.free_course_access_grants g
    join public.free_tool_leads l on l.id = g.lead_id
    where g.id = p_grant_id and g.lead_id = p_lead_id and g.course = p_course
      and l.tool = p_course and g.revoked_at is null and g.expires_at > v_now
  ) then return jsonb_build_object('status', 'not_configured'); end if;

  -- A lost/ambiguous send is never automatically retried, even after the
  -- normal rolling 60-minute window or the provider's idempotency TTL.
  if exists (select 1 from public.free_course_email_sends
    where lead_id = p_lead_id and course = p_course
      and (status in ('reserved', 'uncertain') or reserved_at > v_now - interval '60 minutes')) then
    return jsonb_build_object('status', 'already_requested');
  end if;

  v_daily := case when v_config.reserved_utc_date = v_day then v_config.daily_reserved else 0 end;
  if v_daily >= v_config.max_daily_emails or v_config.total_reserved >= v_config.max_total_emails then
    return jsonb_build_object('status', 'rate_limited');
  end if;
  insert into public.free_course_email_sends (lead_id, course, grant_id, resend_window, reserved_at)
    values (p_lead_id, p_course, p_grant_id, date_trunc('hour', v_now at time zone 'UTC') at time zone 'UTC', v_now)
    returning id into v_send_id;
  update public.free_course_email_config
    set reserved_utc_date = v_day, daily_reserved = v_daily + 1,
      total_reserved = total_reserved + 1, updated_at = v_now where singleton = true;
  return jsonb_build_object('status', 'reserved', 'send_id', v_send_id);
end;
$$;
revoke all on function public.claim_free_course_return_email(uuid, text, uuid) from public, anon, authenticated;
grant execute on function public.claim_free_course_return_email(uuid, text, uuid) to service_role;
