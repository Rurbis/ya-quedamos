-- Spike only: removes what supabase/spike/setup.sql created in ya-quedamos-dev.
-- Run with `npx supabase db query --remote --yes -f supabase/spike/cleanup.sql`.
drop table if exists public.spike_expenses;
