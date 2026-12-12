-- RELAY100 gives each of the first 100 sellers one free listing. Until now a
-- claim waived the posting fee on every listing that person made afterwards.

alter table public.promo_redemptions add column used_at timestamptz;

-- Anyone who has already listed a priced item free has had theirs.
update public.promo_redemptions p set used_at = now()
where exists (
  select 1 from public.listings l
  where l.seller_id = p.user_id and l.fee_status = 'exempt'
    and l.price is not null and l.bundle_id is null
);

create or replace function public.redeem_promo_code(p_code text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text := upper(trim(p_code));
  v_cap constant int := 100;
  v_count int;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  if v_code <> 'RELAY100' then
    return false;
  end if;

  -- Someone who has claimed can apply the code again only until they've used it.
  if exists (select 1 from promo_redemptions where code = v_code and user_id = auth.uid()) then
    return exists (
      select 1 from promo_redemptions where code = v_code and user_id = auth.uid() and used_at is null
    );
  end if;

  perform pg_advisory_xact_lock(hashtext(v_code));

  select count(*) into v_count from promo_redemptions where code = v_code;
  if v_count >= v_cap then
    return false;
  end if;

  insert into promo_redemptions (code, user_id) values (v_code, auth.uid());
  return true;
end;
$$;

create or replace function public.protect_listing_fee_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  jwt_role text := current_setting('request.jwt.claims', true)::json->>'role';
begin
  if jwt_role is null or jwt_role = 'service_role' then
    return new;
  end if;

  if tg_op = 'UPDATE' then
    -- Nothing legitimately changes fee_status after insert from this path
    -- — 'pending' -> 'paid' only ever happens via stripe-webhook's
    -- service_role update, already exempted above.
    if new.fee_status is distinct from old.fee_status then
      new.fee_status := old.fee_status;
    end if;
    return new;
  end if;

  -- INSERT: 'paid' is never legitimate here (only the webhook sets that).
  -- 'exempt' is only legitimate for a free/donation listing (price is
  -- null), a club-gear/fleet item (createFleetListing always posts these
  -- fee-exempt, priced or not — see supabaseData.ts), or a redeemed
  -- RELAY100 launch-promo claim. Anything else collapses to 'pending' so
  -- the normal Stripe fee flow still applies instead of silently failing.
  if new.fee_status = 'paid' then
    new.fee_status := 'pending';
  elsif new.fee_status = 'exempt' and new.price is not null and new.bundle_id is null then
    -- One claim buys one free listing: spend it here, in the same transaction
    -- as the insert, so a failed insert doesn't use it up.
    update promo_redemptions set used_at = now()
      where user_id = auth.uid() and code = 'RELAY100' and used_at is null;
    if not found then
      if exists (select 1 from promo_redemptions where user_id = auth.uid() and code = 'RELAY100') then
        raise exception 'You have already used your free listing. Remove the code to pay the posting fee.';
      end if;
      new.fee_status := 'pending';
    end if;
  end if;

  return new;
end;
$$;
