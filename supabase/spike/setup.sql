-- Spike only (SPEC-foundation §5). Not a migration: it is run by hand against
-- ya-quedamos-dev with `npx supabase db query --remote --yes -f supabase/spike/setup.sql`
-- and removed afterwards with supabase/spike/cleanup.sql, so the real migration
-- history starts clean.

create table if not exists public.spike_expenses (
  id bigint generated always as identity primary key,
  description text not null,
  amount_minor bigint not null check (amount_minor >= 0),
  paid_by text not null,
  spent_at timestamptz not null default now()
);

alter table public.spike_expenses enable row level security;

-- The project does not expose new tables automatically: grant only what the API needs.
grant select on public.spike_expenses to authenticated;

drop policy if exists "spike: signed-in users read fake expenses" on public.spike_expenses;
create policy "spike: signed-in users read fake expenses"
  on public.spike_expenses for select to authenticated
  using (true);

insert into public.spike_expenses (description, amount_minor, paid_by, spent_at)
select
  'Gasto de prueba #' || g,
  5000 + (g * 7919) % 250000,
  (array['Ana', 'Beto', 'Caro', 'Dani', 'Eli'])[1 + g % 5],
  timestamptz '2026-11-01' + make_interval(hours => g * 7)
from generate_series(1, 100) as g
where not exists (select 1 from public.spike_expenses);
