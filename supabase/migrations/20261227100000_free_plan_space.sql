-- The space of the free plan (SPEC.md §8 and §20.9): the daily task measures it and tells the author
-- at 80 %, before anybody finds out because an expense cannot be saved.

alter table private.platform_alerts drop constraint platform_alerts_kind_check;
alter table private.platform_alerts add constraint platform_alerts_kind_check check (
  kind in ('scan_out_of_credit', 'scan_misconfigured', 'database_almost_full', 'photos_almost_full')
);

-- In bytes. The free plan gives 500 MB of database and 1 GB of files: https://supabase.com/pricing
create function private.free_plan_space()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'database', jsonb_build_object(
      'used', pg_database_size(current_database()), 'limit', 500 * 1024 * 1024
    ),
    'photos', jsonb_build_object(
      'used', (select coalesce(sum((metadata ->> 'size')::bigint), 0) from storage.objects),
      'limit', 1024 * 1024 * 1024
    )
  )
$$;

-- One open alert for each thing that is almost full. It closes by itself when there is room again; if
-- the author closes it and nothing changed, it comes back the next day.
create function private.watch_free_space()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  name text;
  space jsonb;
begin
  for name, space in select * from jsonb_each(private.free_plan_space()) loop
    if (space ->> 'used')::numeric >= 0.8 * (space ->> 'limit')::numeric then
      insert into private.platform_alerts (kind) values (name || '_almost_full')
        on conflict (kind) where resolved_at is null do update set last_seen_at = now();
    else
      update private.platform_alerts set resolved_at = now()
        where kind = name || '_almost_full' and resolved_at is null;
    end if;
  end loop;
end;
$$;

-- ── The daily task starts by measuring ──────────────────────────────────────────────────────────

-- What it did until now, with the same body.
alter function public.run_daily_tasks() rename to write_due_expenses;
alter function public.write_due_expenses() set schema private;

create function public.run_daily_tasks()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.watch_free_space();
  return private.write_due_expenses();
end;
$$;

-- ── The panel shows it ──────────────────────────────────────────────────────────────────────────

-- The numbers it had, with the same body: it still refuses anybody who is not the author.
alter function public.platform_overview() rename to platform_numbers;
alter function public.platform_numbers() set schema private;

create function public.platform_overview()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select private.platform_numbers() || jsonb_build_object('space', private.free_plan_space())
$$;

-- ── Who may call what ───────────────────────────────────────────────────────────────────────────

revoke execute on function
  private.free_plan_space(),
  private.watch_free_space(),
  private.write_due_expenses(),
  private.platform_numbers(),
  public.run_daily_tasks(),
  public.platform_overview()
from public, anon, authenticated, service_role;
grant execute on function public.run_daily_tasks() to service_role;
grant execute on function public.platform_overview() to authenticated;
