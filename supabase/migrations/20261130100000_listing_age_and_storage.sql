-- Two optional buyer-facing facts on a listing: when the item was bought new
-- (month precision, stored as the first of that month) and how it has been
-- stored. Both are nullable so existing listings and club-gear lots are
-- unaffected. They are descriptive only; nothing else reads them.

alter table public.listings
  add column bought_new_on date,
  add column storage_condition text;

alter table public.listings
  add constraint listings_storage_condition_check
    check (storage_condition is null or storage_condition in
      ('indoors', 'garage-shed', 'outdoors-covered', 'storage-unit')),
  add constraint listings_bought_new_on_check
    check (bought_new_on is null
      or (bought_new_on >= date '1980-01-01' and bought_new_on <= current_date + 1));
