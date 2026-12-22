-- Notifications (SPEC-notifications.md): the bell, Web Push and debt reminders.
--
-- The database writes each notification in the same transaction as the action that causes it, so no screen
-- can forget one and nobody can write one by hand. Who receives it, and through which channel, is decided
-- here too, with what that person chose.

-- What each person wants, in four groups and two channels. Without a row, everything is on.
create table public.notification_settings (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  expenses_bell boolean not null default true,
  expenses_push boolean not null default true,
  payments_bell boolean not null default true,
  payments_push boolean not null default true,
  reminders_bell boolean not null default true,
  reminders_push boolean not null default true,
  requests_bell boolean not null default true,
  requests_push boolean not null default true,
  updated_at timestamptz not null default now()
);

-- Each device that accepted Web Push. Only the Worker reads them, with the secret key.
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  endpoint text not null unique,
  -- The keys of the device, in base64url: a P-256 point (65 bytes) and a secret of 16 bytes (RFC 8291).
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now(),
  last_sent_at timestamptz,

  -- The Worker only sends to the push services of the browsers; the local address is for the tests.
  constraint push_subscriptions_endpoint_web check (
    char_length(endpoint) <= 1000
    and (endpoint ~ '^https://[^/]+/' or endpoint ~ '^http://127\.0\.0\.1:[0-9]+/')
  ),
  constraint push_subscriptions_p256dh_point check (p256dh ~ '^B[A-Za-z0-9_-]{86}$'),
  constraint push_subscriptions_auth_secret check (auth ~ '^[A-Za-z0-9_-]{22}$')
);
create index push_subscriptions_of on public.push_subscriptions (user_id, created_at);

create table public.notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  plan_id uuid not null references public.plans (id) on delete cascade,
  kind text not null,
  -- The expense, payment, request or member it is about.
  entity_id uuid not null,
  -- Names, description and amount as they were: they read the same after somebody renames things.
  facts jsonb not null default '{}',
  in_bell boolean not null,
  push_state text not null,
  push_claimed_at timestamptz,
  created_at timestamptz not null default now(),
  read_at timestamptz,

  constraint notifications_kind_known check (kind in (
    'expense_added', 'recurring_added', 'join_request', 'payment_to_confirm', 'payment_confirmed',
    'payment_rejected', 'debt_reminder'
  )),
  constraint notifications_push_state_known
    check (push_state in ('none', 'pending', 'sending', 'sent', 'failed')),
  constraint notifications_go_somewhere check (in_bell or push_state <> 'none')
);
create index notifications_bell on public.notifications (user_id, id desc) where in_bell;
create index notifications_unread on public.notifications (user_id) where in_bell and read_at is null;
create index notifications_to_push on public.notifications (id) where push_state in ('pending', 'sending');
create index notifications_age on public.notifications (created_at);

-- Who reminded whom, for the limit of one every 24 hours.
create table public.debt_reminders (
  id bigint generated always as identity primary key,
  plan_id uuid not null references public.plans (id) on delete cascade,
  from_member_id uuid not null,
  to_member_id uuid not null,
  created_at timestamptz not null default now(),

  constraint debt_reminders_from_in_plan
    foreign key (plan_id, from_member_id) references public.plan_members (plan_id, id),
  constraint debt_reminders_to_in_plan
    foreign key (plan_id, to_member_id) references public.plan_members (plan_id, id)
);
create index debt_reminders_recent
  on public.debt_reminders (plan_id, from_member_id, to_member_id, created_at desc);

alter table public.notification_settings enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.notifications enable row level security;
alter table public.debt_reminders enable row level security;

revoke all on public.notification_settings, public.push_subscriptions, public.notifications,
  public.debt_reminders from anon, authenticated;
grant select on public.notification_settings, public.notifications, public.debt_reminders
  to authenticated;

create policy "People read their own settings"
  on public.notification_settings for select to authenticated
  using (user_id = (select auth.uid()));
create policy "People read their own bell"
  on public.notifications for select to authenticated
  using (user_id = (select auth.uid()) and in_bell);
create policy "Members read the reminders of their Plans"
  on public.debt_reminders for select to authenticated
  using (plan_id in (select private.my_plan_ids()));

-- The bell changes while the app is open (Supabase Realtime, with the policy above).
alter publication supabase_realtime add table public.notifications;

-- The group each kind belongs to, for the settings.
create function private.notification_group(kind text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when kind in ('expense_added', 'recurring_added') then 'expenses'
    when kind in ('payment_to_confirm', 'payment_confirmed', 'payment_rejected') then 'payments'
    when kind = 'debt_reminder' then 'reminders'
    when kind = 'join_request' then 'requests'
  end
$$;

-- Writes one notification for one person, through the channels they want. Nothing if they want none.
create function private.notify(target uuid, plan uuid, kind text, entity uuid, facts jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  wanted public.notification_settings;
  bell boolean := true;
  push boolean := true;
begin
  if target is null then
    return;
  end if;
  select * into wanted from public.notification_settings where user_id = target;
  if wanted.user_id is not null then
    case private.notification_group(kind)
      when 'expenses' then bell := wanted.expenses_bell; push := wanted.expenses_push;
      when 'payments' then bell := wanted.payments_bell; push := wanted.payments_push;
      when 'reminders' then bell := wanted.reminders_bell; push := wanted.reminders_push;
      else bell := wanted.requests_bell; push := wanted.requests_push;
    end case;
  end if;
  push := push and exists (select 1 from public.push_subscriptions where user_id = target);
  if bell or push then
    insert into public.notifications (user_id, plan_id, kind, entity_id, facts, in_bell, push_state)
    values (target, plan, kind, entity, facts, bell, case when push then 'pending' else 'none' end);
  end if;
end;
$$;

-- What every notification of a Plan says about it, and about who did it.
create function private.notice_facts(plan uuid, actor uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'plan', plan_row.name, 'emoji', plan_row.emoji, 'currency', plan_row.currency,
    'actor', (select display_name from public.plan_members where id = actor)
  )
  from public.plans as plan_row
  where plan_row.id = plan
$$;

-- People who can receive notifications in a Plan: active and with an account.
create function private.reachable_members(plan uuid)
returns setof public.plan_members
language sql
stable
security definer
set search_path = ''
as $$
  select * from public.plan_members
  where plan_id = plan and status = 'active' and user_id is not null
$$;

-- Expenses and payments, from the history that their functions already write.
create function private.notify_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  facts jsonb;
  payment public.settlements;
begin
  if new.action not in (
    'expense.created', 'recurring.ran', 'settlement.created', 'settlement.confirmed',
    'settlement.rejected'
  ) then
    return null;
  end if;
  facts := private.notice_facts(new.plan_id, new.actor_member_id);

  if new.action in ('expense.created', 'recurring.ran') then
    facts := facts || jsonb_build_object(
      'description', new.changes ->> 'description',
      'amount_minor', (new.changes ->> 'amount_minor')::bigint
    );
    perform private.notify(
      member.user_id, new.plan_id,
      case new.action when 'expense.created' then 'expense_added' else 'recurring_added' end,
      new.entity_id, facts
    )
    from private.reachable_members(new.plan_id) as member
    where member.id is distinct from new.actor_member_id;
    return null;
  end if;

  select * into payment from public.settlements where id = new.entity_id;
  facts := facts || jsonb_build_object(
    'from', (select display_name from public.plan_members where id = payment.from_member_id),
    'to', (select display_name from public.plan_members where id = payment.to_member_id),
    'amount_minor', payment.amount_minor
  );
  if new.action = 'settlement.created' then
    -- Whoever has to confirm it: who receives it, or the admins when they cannot.
    -- `yours`: the money was for them, not for somebody an admin answers for.
    perform private.notify(
      member.user_id, new.plan_id, 'payment_to_confirm', payment.id,
      facts || jsonb_build_object('yours', member.id = payment.to_member_id)
    )
    from private.reachable_members(new.plan_id) as member
    where member.id is distinct from new.actor_member_id
      and private.answers_for(member, payment.to_member_id);
  else
    perform private.notify(
      member.user_id, new.plan_id,
      case new.action when 'settlement.confirmed' then 'payment_confirmed' else 'payment_rejected' end,
      -- `yours`: they paid it, rather than wrote it down for somebody else.
      payment.id, facts || jsonb_build_object('yours', member.id = payment.from_member_id)
    )
    from private.reachable_members(new.plan_id) as member
    where member.id is distinct from new.actor_member_id
      and member.id in (payment.from_member_id, payment.created_by_member_id);
  end if;
  return null;
end;
$$;

create trigger notify_activity
  after insert on public.activity_log
  for each row execute function private.notify_activity();

-- The admins hear of who wants to come in.
create function private.notify_join_request()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.notify(
    member.user_id, new.plan_id, 'join_request', new.id,
    private.notice_facts(new.plan_id, null) || jsonb_build_object(
      'actor', (select display_name from public.profiles where id = new.user_id)
    )
  )
  from private.reachable_members(new.plan_id) as member
  where member.role = 'admin';
  return null;
end;
$$;

create trigger notify_join_request
  after insert on public.join_requests
  for each row when (new.status = 'pending')
  execute function private.notify_join_request();

-- Everything in the bell, read: the screen Avisos is open.
create function public.mark_notifications_read()
returns void
language sql
security definer
set search_path = ''
as $$
  update public.notifications set read_at = now()
  where user_id = auth.uid() and in_bell and read_at is null
$$;

create function public.save_notification_settings(
  expenses_bell boolean,
  expenses_push boolean,
  payments_bell boolean,
  payments_push boolean,
  reminders_bell boolean,
  reminders_push boolean,
  requests_bell boolean,
  requests_push boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not_signed_in';
  end if;
  insert into public.notification_settings (
    user_id, expenses_bell, expenses_push, payments_bell, payments_push, reminders_bell,
    reminders_push, requests_bell, requests_push
  )
  values (
    auth.uid(), coalesce(expenses_bell, true), coalesce(expenses_push, true),
    coalesce(payments_bell, true), coalesce(payments_push, true), coalesce(reminders_bell, true),
    coalesce(reminders_push, true), coalesce(requests_bell, true), coalesce(requests_push, true)
  )
  on conflict (user_id) do update set
    expenses_bell = excluded.expenses_bell,
    expenses_push = excluded.expenses_push,
    payments_bell = excluded.payments_bell,
    payments_push = excluded.payments_push,
    reminders_bell = excluded.reminders_bell,
    reminders_push = excluded.reminders_push,
    requests_bell = excluded.requests_bell,
    requests_push = excluded.requests_push,
    updated_at = now();
end;
$$;

-- This device accepted push. The same device signed in with another account changes owner.
create function public.save_push_subscription(endpoint text, p256dh text, auth_secret text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := auth.uid();
begin
  if me is null then
    raise exception 'not_signed_in';
  end if;
  -- The clock, not the transaction, so that the newest is always last.
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, created_at)
  values (me, save_push_subscription.endpoint, save_push_subscription.p256dh, auth_secret, clock_timestamp())
  on conflict on constraint push_subscriptions_endpoint_key do update set
    user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth,
    created_at = excluded.created_at;
  -- Ten devices at most: the oldest goes.
  delete from public.push_subscriptions
  where id in (
    select id from public.push_subscriptions
    where user_id = me
    order by created_at desc, id
    offset 10
  );
end;
$$;

-- One device of this person, or all of them when signing out everywhere (endpoint null).
create function public.forget_push_subscription(endpoint text default null)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.push_subscriptions
  where user_id = auth.uid()
    and (forget_push_subscription.endpoint is null
      or push_subscriptions.endpoint = forget_push_subscription.endpoint)
$$;

-- Who is owed reminds who owes, in the same Plan, once every 24 hours. Returns when it went out.
create function public.remind_debt(plan_id uuid, member_id uuid)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant public.plan_members := private.enter_plan(plan_id);
  debtor constant public.plan_members := private.find_member(plan_id, member_id);
  my_balance bigint;
  owed bigint;
begin
  if debtor.id = me.id then
    raise exception 'nothing_to_remind';
  end if;
  if debtor.user_id is null then
    raise exception 'reminder_needs_account';
  end if;
  select balance_minor into my_balance from private.member_balances(plan_id) where member_balances.member_id = me.id;
  select -balance_minor into owed from private.member_balances(plan_id) where member_balances.member_id = debtor.id;
  if coalesce(my_balance, 0) <= 0 or coalesce(owed, 0) <= 0 then
    raise exception 'nothing_to_remind';
  end if;
  if exists (
    select 1 from public.debt_reminders as reminder
    where reminder.plan_id = remind_debt.plan_id and reminder.from_member_id = me.id
      and reminder.to_member_id = debtor.id and reminder.created_at > now() - interval '24 hours'
  ) then
    raise exception 'reminded_recently';
  end if;

  insert into public.debt_reminders (plan_id, from_member_id, to_member_id)
  values (remind_debt.plan_id, me.id, debtor.id);
  perform private.notify(
    debtor.user_id, remind_debt.plan_id, 'debt_reminder', debtor.id,
    private.notice_facts(remind_debt.plan_id, me.id) || jsonb_build_object('amount_minor', owed)
  );
  return now();
end;
$$;

-- For the Worker, with the secret key: up to `deliveries` pushes to send, each with its device. They stay
-- set aside for five minutes; if the Worker does not say how they ended, they can be taken again.
create function public.claim_pushes(deliveries integer default 10)
returns table (
  notification_id bigint,
  endpoint text,
  p256dh text,
  auth text,
  kind text,
  plan_id uuid,
  entity_id uuid,
  facts jsonb
)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  waiting public.notifications;
  devices integer;
  taken integer := 0;
begin
  for waiting in
    select * from public.notifications
    where (push_state = 'pending' or (push_state = 'sending' and push_claimed_at < now() - interval '5 minutes'))
      and created_at > now() - interval '1 day'
    order by id
    limit greatest(deliveries, 0)
    for update skip locked
  loop
    select count(*) into devices from public.push_subscriptions where user_id = waiting.user_id;
    if devices = 0 then
      update public.notifications set push_state = 'failed' where id = waiting.id;
      continue;
    end if;
    exit when taken > 0 and taken + devices > deliveries;
    update public.notifications set push_state = 'sending', push_claimed_at = now() where id = waiting.id;
    taken := taken + devices;
    return query
      select waiting.id, device.endpoint, device.p256dh, device.auth, waiting.kind, waiting.plan_id,
        waiting.entity_id, waiting.facts
      from public.push_subscriptions as device
      where device.user_id = waiting.user_id
      order by device.created_at desc;
  end loop;
end;
$$;

-- How the pushes ended. `retry` goes back to the line; `gone` are devices that no longer exist.
create function public.finish_pushes(
  sent bigint[],
  failed bigint[],
  retry bigint[],
  delivered text[],
  gone text[]
)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.notifications set push_state = 'sent' where id = any(sent) and push_state = 'sending';
  update public.notifications set push_state = 'failed' where id = any(failed) and push_state = 'sending';
  update public.notifications set push_state = 'pending', push_claimed_at = null
    where id = any(retry) and push_state = 'sending';
  update public.push_subscriptions set last_sent_at = now() where endpoint = any(delivered);
  delete from public.push_subscriptions where endpoint = any(gone);
$$;

-- The daily task: notifications last 60 days, and a push that waited a whole day no longer goes.
create function public.forget_old_notifications()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  forgotten integer;
begin
  update public.notifications set push_state = 'failed'
  where push_state in ('pending', 'sending') and created_at <= now() - interval '1 day';
  delete from public.notifications where created_at < now() - interval '60 days';
  get diagnostics forgotten = row_count;
  delete from public.debt_reminders where created_at < now() - interval '60 days';
  return forgotten;
end;
$$;

revoke all on function
  private.notification_group(text),
  private.notify(uuid, uuid, text, uuid, jsonb),
  private.notice_facts(uuid, uuid),
  private.reachable_members(uuid),
  private.notify_activity(),
  private.notify_join_request(),
  public.mark_notifications_read(),
  public.save_notification_settings(boolean, boolean, boolean, boolean, boolean, boolean, boolean, boolean),
  public.save_push_subscription(text, text, text),
  public.forget_push_subscription(text),
  public.remind_debt(uuid, uuid),
  public.claim_pushes(integer),
  public.finish_pushes(bigint[], bigint[], bigint[], text[], text[]),
  public.forget_old_notifications()
from public, anon, authenticated;

grant execute on function
  public.mark_notifications_read(),
  public.save_notification_settings(boolean, boolean, boolean, boolean, boolean, boolean, boolean, boolean),
  public.save_push_subscription(text, text, text),
  public.forget_push_subscription(text),
  public.remind_debt(uuid, uuid)
to authenticated;

grant execute on function
  public.claim_pushes(integer),
  public.finish_pushes(bigint[], bigint[], bigint[], text[], text[]),
  public.forget_old_notifications()
to service_role;
