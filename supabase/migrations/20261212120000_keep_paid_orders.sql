-- The privacy policy says order and payment records are kept for six years,
-- but orders cascade-delete from both profiles and listings, so deleting an
-- account (or a sold listing, straight through the API) took the order and its
-- refund history with it.
--
-- Refuse to delete an order that money has moved on. A trigger rather than
-- changing the foreign keys, so it covers every cascade path while abandoned,
-- unpaid orders still disappear with their listing as before. Raising here
-- aborts the whole delete, including the profile or listing that started it.
--
-- To close the account of someone with paid orders: remove their listings'
-- photos and messages and anonymise the profile and auth user instead.

create or replace function public.keep_paid_orders()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (old.status in ('paid', 'refunded') or old.stripe_payment_intent_id is not null)
     -- Six years from the end of the financial year is at most seven from the order.
     and old.created_at > now() - interval '7 years' then
    raise exception 'Order % has a payment on it and must be kept for tax records', old.id
      using errcode = 'restrict_violation';
  end if;
  return old;
end;
$$;

create trigger trg_keep_paid_orders
  before delete on public.orders
  for each row execute function public.keep_paid_orders();
