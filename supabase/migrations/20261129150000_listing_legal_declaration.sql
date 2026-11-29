-- Every new listing now carries the seller's declaration that they own the
-- item outright and that it isn't loaned/NHS/council property, re-welded or
-- remanufactured, or a prescription-only clinical device.
--
-- The declaration is enforced here, not just in the form: a trigger rejects
-- any new listing that doesn't set legal_declaration_accepted, and stamps the
-- acceptance time itself (now()), so a client can neither skip the checkbox
-- nor back-date or edit the timestamp. Once accepted it can't be withdrawn
-- or altered by an update. legal_declaration_version records which wording
-- the seller saw (see LEGAL_DECLARATION_VERSION in src/lib/consent.ts).
--
-- Listings created before this migration have legal_declaration_accepted =
-- false and no timestamp; editing one asks the seller to accept it then.

alter table public.listings
  add column legal_declaration_accepted boolean not null default false,
  add column legal_declaration_accepted_at timestamptz,
  add column legal_declaration_version text;

create or replace function public.enforce_listing_legal_declaration()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.legal_declaration_accepted is not true then
      raise exception 'You must confirm the ownership and safety declaration before listing.'
        using errcode = '23514';
    end if;
    new.legal_declaration_accepted_at := now();
  else
    if old.legal_declaration_accepted then
      -- Already accepted: lock it, whatever the update tries to set.
      new.legal_declaration_accepted := true;
      new.legal_declaration_accepted_at := old.legal_declaration_accepted_at;
      new.legal_declaration_version := old.legal_declaration_version;
    elsif new.legal_declaration_accepted then
      new.legal_declaration_accepted_at := now();
    else
      new.legal_declaration_accepted_at := null;
      new.legal_declaration_version := null;
    end if;
  end if;
  return new;
end;
$$;

create trigger listings_legal_declaration
  before insert or update on public.listings
  for each row execute function public.enforce_listing_legal_declaration();

-- Trigger function: never meant to be called through the API.
revoke execute on function public.enforce_listing_legal_declaration() from public, anon, authenticated;
