-- Only for the local database and CI: `supabase db push` never runs this file.

-- The end-to-end tests read more tickets in a day than everybody is allowed to.
update private.scan_settings set daily_total = 100000;
