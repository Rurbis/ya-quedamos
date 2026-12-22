-- The panel of the platform (SPEC-platform-admin.md): numbers for the author of the app, the switch and
-- limits of reading tickets, the alerts and the email about them, and a record of the daily task.

-- ── Who the author is ───────────────────────────────────────────────────────────────────────────

-- Out of reach of the API: nobody can read who is in it, nor put themselves in it. Only SQL run by the
-- owner of the database adds somebody (docs/guia-de-pruebas.md, 15.1).
create table private.platform_admins (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);
revoke all on private.platform_admins from anon, authenticated;
alter table private.platform_admins enable row level security;

create function private.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from private.platform_admins where user_id = (select auth.uid()))
$$;

create function private.require_platform_admin()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_platform_admin() then
    raise exception 'not_allowed';
  end if;
end;
$$;

-- Only about the caller: whether Ajustes shows the way to the panel.
create function public.am_i_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_platform_admin()
$$;

-- ── What the panel changes and remembers ────────────────────────────────────────────────────────

alter table private.scan_settings add column updated_at timestamptz not null default now();

-- When the email about it went out. Null: it has not, or it has to go again.
alter table private.platform_alerts add column emailed_at timestamptz;

-- Each complete run of the daily task (src/lib/daily/daily-task.ts). Only counts.
create table private.daily_runs (
  id bigint generated always as identity primary key,
  ran_at timestamptz not null default now(),
  created integer not null check (created >= 0),
  paused integer not null check (paused >= 0),
  photos integer not null check (photos >= 0),
  forgotten integer not null check (forgotten >= 0),
  pushed integer not null check (pushed >= 0),
  -- The steps that failed: photos, notices, push or email.
  failed text[] not null default '{}' check (failed <@ array['photos', 'notices', 'push', 'email'])
);
create index daily_runs_newest on private.daily_runs (ran_at desc);
revoke all on private.daily_runs from anon, authenticated;
alter table private.daily_runs enable row level security;

-- The people active in the last 30 days are counted from here.
create index activity_log_recent on public.activity_log (created_at);

-- ── The numbers ─────────────────────────────────────────────────────────────────────────────────

-- Everything the panel shows, in one answer. Only counts: no names, emails, ids of people or Plans.
create function public.platform_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  month_start constant timestamptz := private.start_of('month');
  day_start constant timestamptz := private.start_of('day');
  since constant timestamptz := now() - interval '30 days';
  today constant date := (now() at time zone 'America/Mexico_City')::date;
begin
  perform private.require_platform_admin();

  return jsonb_build_object(
    'generated_at', now(),
    'alerts', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', id, 'kind', kind, 'created_at', created_at, 'last_seen_at', last_seen_at,
          'times', times, 'emailed_at', emailed_at
        ) order by created_at
      )
      from private.platform_alerts
      where resolved_at is null
    ), '[]'),
    'scans', (
      select jsonb_build_object(
        'is_on', is_on,
        'paused_until', case when paused_until > now() then paused_until end,
        'monthly_per_person', monthly_per_person,
        'daily_total', daily_total,
        'updated_at', updated_at,
        'today', (select count(*) from private.receipt_scans where created_at >= day_start),
        'month', (
          select jsonb_build_object(
            'asked', count(*),
            'read', count(*) filter (where outcome = 'read'),
            'not_a_receipt', count(*) filter (where outcome = 'not_a_receipt'),
            'busy', count(*) filter (where outcome = 'busy'),
            'bad_answer', count(*) filter (where outcome = 'bad_answer'),
            'out_of_credit', count(*) filter (where outcome = 'out_of_credit'),
            'misconfigured', count(*) filter (where outcome = 'misconfigured'),
            'input_tokens', coalesce(sum(input_tokens), 0),
            'output_tokens', coalesce(sum(output_tokens), 0)
          )
          from private.receipt_scans
          where created_at >= month_start
        ),
        -- The last 30 days, the days without tickets included.
        'days', (
          select jsonb_agg(jsonb_build_object('day', day::date, 'asked', coalesce(asked, 0)) order by day)
          from generate_series(today - 29, today, interval '1 day') as day
          left join (
            select (created_at at time zone 'America/Mexico_City')::date as on_day, count(*) as asked
            from private.receipt_scans
            where created_at >= private.start_of('day') - interval '30 days'
            group by 1
          ) as counted on counted.on_day = day::date
        )
      )
      from private.scan_settings
    ),
    'people', jsonb_build_object(
      'accounts', (select count(*) from public.profiles),
      'new', (select count(*) from public.profiles where created_at >= since),
      -- Whoever did something that went to an Activity. Signing in does not count.
      'active', (
        select count(distinct member.user_id)
        from public.activity_log as entry
        join public.plan_members as member
          on member.plan_id = entry.plan_id and member.id = entry.actor_member_id
        where entry.created_at >= since and member.user_id is not null
      )
    ),
    'plans', (
      select jsonb_build_object(
        'open', count(*) filter (where status = 'active'),
        'moving', count(*) filter (where status = 'active' and last_activity_at >= since),
        'archived', count(*) filter (where status = 'archived')
      )
      from public.plans
    ),
    'push', jsonb_build_object(
      'devices', (select count(*) from public.push_subscriptions),
      'sent', (
        select count(*) from public.notifications where push_state = 'sent' and created_at >= since
      ),
      'failed', (
        select count(*) from public.notifications where push_state = 'failed' and created_at >= since
      )
    ),
    'daily', (
      select jsonb_build_object(
        'ran_at', ran_at, 'created', created, 'paused', paused, 'photos', photos,
        'forgotten', forgotten, 'pushed', pushed, 'failed', to_jsonb(failed),
        -- It runs every day at 06:00 in Mexico: two hours of slack.
        'late', ran_at < now() - interval '26 hours'
      )
      from private.daily_runs
      order by ran_at desc
      limit 1
    )
  );
end;
$$;

-- ── What the author changes ─────────────────────────────────────────────────────────────────────

-- 500 a day, about 0.0025 USD each, is 37.50 USD in the worst month. More needs a new migration.
create function public.update_scan_settings(
  is_on boolean,
  monthly_per_person integer,
  daily_total integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_platform_admin();
  if is_on is null
    or monthly_per_person is null or monthly_per_person not between 0 and 100
    or daily_total is null or daily_total not between 0 and 500
  then
    raise exception 'scan_limits_out_of_range';
  end if;

  update private.scan_settings as settings
    set is_on = update_scan_settings.is_on,
        monthly_per_person = update_scan_settings.monthly_per_person,
        daily_total = update_scan_settings.daily_total,
        updated_at = now()
    where settings.only_row;
end;
$$;

-- Ends the pause after the credit ran out: the next ticket tries again.
create function public.resume_scans()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_platform_admin();
  update private.scan_settings set paused_until = null, updated_at = now() where only_row;
end;
$$;

-- An alert that is already closed, or that never existed, stays as it is.
create function public.resolve_platform_alert(alert_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_platform_admin();
  update private.platform_alerts set resolved_at = now()
    where id = alert_id and resolved_at is null;
end;
$$;

-- ── Only the Worker ─────────────────────────────────────────────────────────────────────────────

-- Takes the open alerts that have not been emailed, if no email went out in the last 24 hours, and says
-- where to send them. Null when there is nothing to send. Taking and marking are one step: two scans
-- that fail at once do not send two emails.
create function public.claim_alert_email()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  recipients text[];
  claimed jsonb;
begin
  perform pg_advisory_xact_lock(hashtextextended('claim_alert_email', 0));

  if exists (
    select 1 from private.platform_alerts where emailed_at > now() - interval '24 hours'
  ) then
    return null;
  end if;

  select array_agg(account.email::text order by admin.created_at) into recipients
  from private.platform_admins as admin
  join auth.users as account on account.id = admin.user_id
  where account.email is not null;
  if recipients is null then
    return null;
  end if;

  with taken as (
    update private.platform_alerts set emailed_at = now()
      where resolved_at is null and emailed_at is null
      returning id, kind, times, created_at
  )
  select jsonb_agg(
      jsonb_build_object('id', id, 'kind', kind, 'times', times, 'created_at', created_at)
      order by created_at
    )
    into claimed
    from taken;
  if claimed is null then
    return null;
  end if;

  return jsonb_build_object('alerts', claimed, 'to', to_jsonb(recipients), 'claimed_at', now());
end;
$$;

-- The email did not go: those alerts wait for the next try.
create function public.release_alert_email(alert_ids bigint[], claimed_at timestamptz)
returns void
language sql
security definer
set search_path = ''
as $$
  update private.platform_alerts set emailed_at = null
    where id = any (alert_ids) and emailed_at = claimed_at
$$;

-- What the daily task did. The runs of the last 60 days are kept.
create function public.record_daily_run(report jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into private.daily_runs (created, paused, photos, forgotten, pushed, failed)
    values (
      (report ->> 'created')::integer,
      (report ->> 'paused')::integer,
      (report ->> 'photos')::integer,
      (report ->> 'forgotten')::integer,
      (report ->> 'pushed')::integer,
      coalesce(
        (select array_agg(step) from jsonb_array_elements_text(report -> 'failed') as step),
        '{}'
      )
    );
  delete from private.daily_runs where ran_at < now() - interval '60 days';
end;
$$;

-- ── Who may call what ───────────────────────────────────────────────────────────────────────────

revoke execute on function
  private.is_platform_admin(),
  private.require_platform_admin(),
  public.am_i_platform_admin(),
  public.platform_overview(),
  public.update_scan_settings(boolean, integer, integer),
  public.resume_scans(),
  public.resolve_platform_alert(bigint),
  public.claim_alert_email(),
  public.release_alert_email(bigint[], timestamptz),
  public.record_daily_run(jsonb)
from public, anon, authenticated;
grant execute on function
  public.am_i_platform_admin(),
  public.platform_overview(),
  public.update_scan_settings(boolean, integer, integer),
  public.resume_scans(),
  public.resolve_platform_alert(bigint)
to authenticated;
grant execute on function
  public.claim_alert_email(),
  public.release_alert_email(bigint[], timestamptz),
  public.record_daily_run(jsonb)
to service_role;
