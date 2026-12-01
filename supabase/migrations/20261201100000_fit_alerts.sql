-- Biometric fit alerts: "tell me when a chair that fits me is listed".
--
-- Separate from saved_searches on purpose — a saved search mirrors Browse's
-- filters (sport/condition/price), whereas a fit alert matches the numeric
-- body-fit specs (seat width range, camber) that decide whether a sports
-- chair is usable at all.
--
-- user_id only (no free-text email column): an alert is addressed to a
-- verified account, so nobody can subscribe someone else's address, and the
-- send step looks the email up from auth at delivery time.

create table public.saved_fit_alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  -- Matches listings.sport. Null = any sport.
  sport_category text,
  min_seat_width_cm numeric(5,1),
  max_seat_width_cm numeric(5,1),
  -- Degrees. Matched with a small tolerance (see _shared/fitAlerts.ts).
  camber_angle numeric(4,1),
  created_at timestamptz not null default now(),
  constraint fit_alert_not_empty check (
    sport_category is not null
    or min_seat_width_cm is not null
    or max_seat_width_cm is not null
    or camber_angle is not null
  ),
  constraint fit_alert_seat_range check (
    (min_seat_width_cm is null or min_seat_width_cm between 20 and 80)
    and (max_seat_width_cm is null or max_seat_width_cm between 20 and 80)
    and (min_seat_width_cm is null or max_seat_width_cm is null or min_seat_width_cm <= max_seat_width_cm)
  ),
  constraint fit_alert_camber_range check (camber_angle is null or camber_angle between 0 and 30)
);

create index idx_saved_fit_alerts_user_id on public.saved_fit_alerts(user_id);
create index idx_saved_fit_alerts_sport on public.saved_fit_alerts(sport_category);

alter table public.saved_fit_alerts enable row level security;

create policy "Users can view their own fit alerts"
  on public.saved_fit_alerts for select using (auth.uid() = user_id);
create policy "Users can create fit alerts"
  on public.saved_fit_alerts for insert with check (auth.uid() = user_id);
create policy "Users can delete their own fit alerts"
  on public.saved_fit_alerts for delete using (auth.uid() = user_id);

-- Cap per user so one account can't fan out unbounded matching work.
create or replace function public.limit_fit_alerts_per_user()
returns trigger language plpgsql as $$
begin
  if (select count(*) from public.saved_fit_alerts where user_id = new.user_id) >= 10 then
    raise exception 'You can keep up to 10 fit alerts. Remove one to add another.';
  end if;
  return new;
end;
$$;

create trigger trg_limit_fit_alerts
  before insert on public.saved_fit_alerts
  for each row execute function public.limit_fit_alerts_per_user();

-- One row per (alert, listing) match. Doubles as the dedupe guard (an alert
-- never fires twice for the same listing) and as the outbox: `payload` is the
-- finished email (to / subject / html / text), `status` records whether it
-- has been handed to a mail provider yet. Service-role only — RLS is on with
-- no policies, so the client can't read other people's addresses.
create table public.fit_alert_notifications (
  id uuid primary key default gen_random_uuid(),
  alert_id uuid not null references public.saved_fit_alerts(id) on delete cascade,
  listing_id uuid not null references public.listings(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  payload jsonb not null,
  status text not null default 'prepared' check (status in ('prepared', 'sent', 'failed')),
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  unique (alert_id, listing_id)
);

create index idx_fit_alert_notifications_status on public.fit_alert_notifications(status);

alter table public.fit_alert_notifications enable row level security;
