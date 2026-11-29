-- Postgres grants EXECUTE on new functions to PUBLIC by default, and this
-- project's default privileges extend that to the API roles. Several
-- SECURITY DEFINER helpers were therefore callable by anyone through
-- /rest/v1/rpc/..., including logged-out visitors.
--
-- The serious one is increment_sales_count: it bumps profiles.sales_count by
-- any amount for any seller id, so anyone could fake (or wipe) a seller's
-- sales record, which feeds a trust signal on their profile. It is only ever
-- called by the stripe-webhook edge function, which uses the service role.

revoke execute on function public.increment_sales_count(uuid, integer)
  from public, anon, authenticated;
grant execute on function public.increment_sales_count(uuid, integer)
  to service_role;

-- Trigger functions are never meant to be called as RPCs. Postgres checks
-- EXECUTE on a trigger function when the trigger is created, not when it
-- fires, so revoking from the API roles does not affect the triggers.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.log_admin_listing_deletion() from public, anon, authenticated;
revoke execute on function public.log_report_status_change() from public, anon, authenticated;
revoke execute on function public.protect_listing_fee_status() from public, anon, authenticated;
revoke execute on function public.protect_privileged_profile_columns() from public, anon, authenticated;
revoke execute on function public.recalculate_seller_rating() from public, anon, authenticated;
revoke execute on function public.require_payouts_for_priced_listing() from public, anon, authenticated;

-- Promo redemption needs a signed-in user (it already raises otherwise), so
-- logged-out callers get a clean permission error instead.
revoke execute on function public.redeem_promo_code(text) from public, anon;
grant execute on function public.redeem_promo_code(text) to authenticated;

-- Left callable on purpose: promo_redemption_count (the logged-out banner
-- reads it), and record_consent / withdraw_consent (signed-in users; they
-- check auth.uid() themselves).
