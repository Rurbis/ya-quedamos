-- Knowing that a ticket is already in the Plan before spending another reading (SPEC-receipts §3).

/*
 * The expense of a Plan whose photo is the same as another one, even if an app sent it smaller or
 * blurrier. `mark` is what the device takes from the photo, 256 bits as hexadecimal
 * (src/lib/receipts/photo-mark.ts), and it travels with the file. Measured with 38 photos in 5 sizes and
 * 2 browsers, the same one differs in 19 bits at most and two different tickets in 69 at least.
 *
 * It runs as whoever asks: they only find what they can already see.
 */
create function public.find_same_ticket(plan_id uuid, mark text)
returns setof public.expenses
language sql
stable
set search_path = ''
as $$
  select expense.*
  from public.expenses as expense
  join storage.objects as photo
    on photo.bucket_id = 'receipts' and photo.name = expense.receipt_path
  cross join lateral (
    select case
      -- The browser writes both, so anything could come in them.
      when find_same_ticket.mark ~ '^[0-9a-f]{64}$'
        and photo.user_metadata ->> 'mark' ~ '^[0-9a-f]{64}$'
      then bit_count(
        ('x' || find_same_ticket.mark)::bit(256)
        # ('x' || (photo.user_metadata ->> 'mark'))::bit(256)
      )
    end as difference
  ) as compared
  where expense.plan_id = find_same_ticket.plan_id and expense.deleted_at is null
    and compared.difference <= 40
  order by compared.difference, expense.created_at desc
  limit 1
$$;

revoke execute on function public.find_same_ticket(uuid, text) from public, anon, authenticated;
grant execute on function public.find_same_ticket(uuid, text) to authenticated;
