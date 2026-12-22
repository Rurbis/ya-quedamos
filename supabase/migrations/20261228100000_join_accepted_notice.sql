-- Whoever asked to come into a Plan hears of it when an admin lets them in (SPEC-notifications §3). Until
-- now they had to look again. Being turned away stays silent: they see it when they open the link.

alter table public.notifications drop constraint notifications_kind_known;
alter table public.notifications add constraint notifications_kind_known check (kind in (
  'expense_added', 'recurring_added', 'join_request', 'join_accepted', 'payment_to_confirm',
  'payment_confirmed', 'payment_rejected', 'debt_reminder'
));

create or replace function private.notification_group(kind text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when kind in ('expense_added', 'recurring_added') then 'expenses'
    when kind in ('payment_to_confirm', 'payment_confirmed', 'payment_rejected') then 'payments'
    when kind = 'debt_reminder' then 'reminders'
    when kind in ('join_request', 'join_accepted') then 'requests'
  end
$$;

create function private.notify_join_accepted()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.notify(
    new.user_id, new.plan_id, 'join_accepted', new.id,
    private.notice_facts(new.plan_id, new.decided_by_member_id)
  );
  return null;
end;
$$;
revoke all on function private.notify_join_accepted() from public;

create trigger notify_join_accepted
  after update of status on public.join_requests
  for each row when (old.status = 'pending' and new.status = 'approved')
  execute function private.notify_join_accepted();
