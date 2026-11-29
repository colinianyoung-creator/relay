# Seller details for HMRC platform reporting — DRAFT

Status: draft for discussion. Do not build until the four questions below are
answered by an accountant or solicitor. Figures are from HMRC's digital
platform reporting guidance as read on 2026-11-28.

## Questions that decide whether and how to build this

1. **Which entity runs Relay?** HMRC's guidance says sole traders running a
   platform do not need to register as an operator. A company, or a person
   managing the platform from the UK through a company, does. Decide the
   structure first; it may change the answer completely.
2. **All sellers, or only reportable ones?** Sellers with fewer than 30 sales
   and €2,000 (about £1,700) or less in a calendar year are not reported. Is
   the platform still required to collect and verify details from them? This
   decides whether we ask everyone at sign-up or only sellers nearing the limit.
3. **What if a seller has no National Insurance number or won't provide one?**
   Self-certification route, what we must do, and what happens to their payouts.
4. **Clubs.** Club gear is currently sold through individual Stripe Express
   accounts (`business_type: 'individual'`). If a club sells as an organisation,
   HMRC wants its legal name, address and company/charity number, not a
   person's details.

## What we already hold

- Stripe Express onboarding collects each seller's name, date of birth,
  address and bank details. Stripe keeps these; we only store the account id.
- `orders` holds price, status, release date and seller, so yearly totals per
  seller can be calculated.
- Nothing holds a tax ID (National Insurance number, UTR, company number) or
  confirms country of residence.

## Proposed design

**Table `seller_tax_details`** (one row per seller)
- `user_id`, `seller_kind` (individual | organisation), `legal_name`,
  `date_of_birth`, address lines, `country_of_residence`
- `tin_type` (ni_number | utr | company_number | charity_number | none),
  `tin` (encrypted), `tin_last_two` (for display), `collected_at`,
  `self_certified_at`
- RLS: sellers cannot read it back. Writes only through a SECURITY DEFINER
  RPC `submit_seller_tax_details` (NI number format validated). Reads only by
  a service-role export function and admins, each logged in the audit log.

**Yearly totals view** `platform_seller_year_totals`
- Per seller, per calendar year: number of goods sales and total consideration.
- Open point: count by payment date or by payout release date (check HMRC).

**When to ask** (pending question 2)
- Recommended: ask for the extra details when a seller reaches 15 sales or
  about £1,200 in a year, and pause further payouts until provided. Sellers
  below that never hand over a National Insurance number.
- Fallback if HMRC requires it from everyone: ask at payouts setup, in the
  existing PayoutsGate step.

**Seller-facing UI**
- A short "Tax details" panel under Account → Payouts, plain wording on why
  we ask and a link to HMRC's explanation.
- NI number input with format check; after saving it shows only the last two
  characters and can be replaced, not viewed.

**Admin**
- Annual export on or before 31 January (HMRC deadline, 11:59pm) of reportable
  sellers for the previous calendar year. First version a CSV; HMRC requires an
  XML upload, so check their schema before building the XML.
- A copy of each seller's reported data must go to that seller by the same
  deadline. Records kept for 5 years.

**Security**
- Encrypt the tax ID at rest (Supabase Vault or pgcrypto with a key held as a
  function secret). Never log it, never include it in error messages,
  feedback, emails or exports other than the HMRC one.

**Policy wording to add**
- Privacy page: new purpose "legal obligation" (HMRC reporting), tax ID as a
  data item, 5-year retention, HMRC as recipient (already listed).
- Terms: payouts may be paused until tax details are provided once a seller
  passes the reporting threshold.

## Build order and size (about one to two days once questions are answered)
1. Migration: table, RPC, totals view, audit logging.
2. Tax details panel and payouts pause check.
3. Admin export (CSV first) and seller copies.
4. Privacy and Terms updates.
