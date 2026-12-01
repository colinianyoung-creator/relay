// Biometric fit alerts. When listings go live, find every saved_fit_alerts
// row they satisfy and PREPARE one email payload per alert/listing pair.
//
// Prepared payloads are stored in fit_alert_notifications (which also stops
// the same alert firing twice for one listing). Nothing is delivered unless
// FIT_ALERTS_SEND=true, and delivery goes through deliverEmail() below — the
// one place to swap in Zoho Mail SMTP (see the note on that function).
import { createClient } from 'npm:@supabase/supabase-js@2';
import { sendEmail, formatMoney, SITE_URL, wrapEmailBody } from './email.ts';

type Supabase = ReturnType<typeof createClient>;

export interface FitAlertListing {
  id: string;
  title: string;
  price: number | null;
  currency: string;
  sport: string;
  location: string;
  seat_width_cm: number | null;
  measurements: { label: string; value: string }[] | null;
  bundle_id: string | null;
}

export interface FitAlert {
  id: string;
  user_id: string;
  sport_category: string | null;
  min_seat_width_cm: number | null;
  max_seat_width_cm: number | null;
  camber_angle: number | null;
}

export interface PreparedEmail {
  to: string;
  subject: string;
  html: string;
  text: string;
}

// Seller-entered camber is free text ("18°", "18 deg"), so take the first
// number. Anything non-numeric counts as "unknown", never as a match.
function firstNumber(value: string | undefined): number | null {
  const m = value?.match(/\d+(?:\.\d+)?/);
  return m ? Number(m[0]) : null;
}

export function listingCamber(listing: FitAlertListing): number | null {
  const entry = listing.measurements?.find((m) => /camber/i.test(m.label));
  return firstNumber(entry?.value);
}

export function listingSeatWidth(listing: FitAlertListing): number | null {
  if (listing.seat_width_cm != null) return Number(listing.seat_width_cm);
  const entry = listing.measurements?.find((m) => /seat\s*width/i.test(m.label));
  return firstNumber(entry?.value);
}

// Camber is set by a wheel-mount position and quoted to the nearest degree or
// so, so ±1.5° counts as the same setup.
export const CAMBER_TOLERANCE_DEG = 1.5;

/**
 * An alert only fires when every constraint it sets is met. If the alert asks
 * about a measurement the listing doesn't state, that's "can't confirm", so no
 * match — a fit alert that says "fits you" without the numbers would be wrong.
 */
export function listingMatchesFitAlert(listing: FitAlertListing, alert: FitAlert): boolean {
  if (alert.sport_category && listing.sport !== alert.sport_category) return false;

  if (alert.min_seat_width_cm != null || alert.max_seat_width_cm != null) {
    const width = listingSeatWidth(listing);
    if (width === null) return false;
    if (alert.min_seat_width_cm != null && width < Number(alert.min_seat_width_cm)) return false;
    if (alert.max_seat_width_cm != null && width > Number(alert.max_seat_width_cm)) return false;
  }

  if (alert.camber_angle != null) {
    const camber = listingCamber(listing);
    if (camber === null) return false;
    if (Math.abs(camber - Number(alert.camber_angle)) > CAMBER_TOLERANCE_DEG) return false;
  }
  return true;
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function buildFitAlertEmail(
  to: string,
  name: string | null,
  listing: FitAlertListing,
): PreparedEmail {
  const link = listing.bundle_id ? `${SITE_URL}/club-gear/${listing.bundle_id}` : `${SITE_URL}/listing/${listing.id}`;
  const width = listingSeatWidth(listing);
  const camber = listingCamber(listing);
  const specs = [width !== null ? `seat width ${width} cm` : null, camber !== null ? `camber ${camber}°` : null]
    .filter(Boolean)
    .join(', ');
  const price = listing.price === null ? 'Free' : formatMoney(listing.price, listing.currency);
  const subject = `A chair that fits your alert: ${listing.title}`;
  const greeting = `Hi ${name ?? 'there'},`;
  const html = wrapEmailBody({
    bodyHtml:
      `<p style="margin: 0 0 12px;">${escapeHtml(greeting)}</p>` +
      `<p style="margin: 0 0 12px;">A new listing matches your fit alert:</p>` +
      `<p style="margin: 0 0 12px;"><strong>${escapeHtml(listing.title)}</strong><br>` +
      `${escapeHtml(price)} · ${escapeHtml(listing.location)}${specs ? `<br>${escapeHtml(specs)}` : ''}</p>` +
      `<p style="margin: 0;">You can stop these emails any time from the Saved tab in your account.</p>`,
    ctaLabel: 'View the listing',
    ctaUrl: link,
  });
  const text = `${greeting}\n\nA new listing matches your fit alert:\n${listing.title} — ${price}, ${listing.location}${
    specs ? ` (${specs})` : ''
  }\n${link}\n\nStop these emails any time from the Saved tab in your account: ${SITE_URL}/account`;
  return { to, subject, html, text };
}

/**
 * The single hand-off point for sending. Today it uses the same Resend sender
 * as every other Relay email.
 *
 * To use Zoho Mail SMTP instead, replace the body with an SMTP send (Deno:
 * `npm:nodemailer`, host smtp.zoho.eu or smtp.zoho.com, port 465 secure,
 * credentials from new ZOHO_SMTP_USER / ZOHO_SMTP_PASSWORD secrets) using the
 * `to`, `subject`, `html` and `text` fields — the payload is already complete.
 */
export async function deliverEmail(email: PreparedEmail): Promise<boolean> {
  try {
    await sendEmail({ to: email.to, subject: email.subject, html: email.html });
    return true;
  } catch (err) {
    console.error('deliverEmail failed', err);
    return false;
  }
}

/**
 * Called when listings go live (check-saved-searches for free listings,
 * stripe-webhook for paid ones). Never throws: alerts are a nicety and must
 * not break a listing going live. Returns how many payloads were prepared.
 */
export async function prepareFitAlerts(supabase: Supabase, listings: FitAlertListing[]): Promise<number> {
  if (listings.length === 0) return 0;
  try {
    const { data: alerts, error } = await supabase
      .from('saved_fit_alerts')
      .select('id, user_id, sport_category, min_seat_width_cm, max_seat_width_cm, camber_angle');
    if (error || !alerts || alerts.length === 0) return 0;

    const send = Deno.env.get('FIT_ALERTS_SEND') === 'true';
    const emailCache = new Map<string, { email: string | null; name: string | null }>();
    let prepared = 0;

    for (const alert of alerts as FitAlert[]) {
      for (const listing of listings) {
        if (!listingMatchesFitAlert(listing, alert)) continue;

        let recipient = emailCache.get(alert.user_id);
        if (!recipient) {
          const [{ data: profile }, authRes] = await Promise.all([
            supabase.from('profiles').select('name').eq('id', alert.user_id).single(),
            supabase.auth.admin.getUserById(alert.user_id),
          ]);
          recipient = { email: authRes.data.user?.email ?? null, name: profile?.name ?? null };
          emailCache.set(alert.user_id, recipient);
        }
        if (!recipient.email) continue;

        const email = buildFitAlertEmail(recipient.email, recipient.name, listing);
        // The unique (alert_id, listing_id) constraint is the dedupe: a
        // conflict means this pair was already prepared, so skip it.
        const { data: row, error: insertError } = await supabase
          .from('fit_alert_notifications')
          .insert({ alert_id: alert.id, listing_id: listing.id, user_id: alert.user_id, payload: email })
          .select('id')
          .single();
        if (insertError || !row) continue;
        prepared += 1;

        if (send) {
          const ok = await deliverEmail(email);
          await supabase
            .from('fit_alert_notifications')
            .update({ status: ok ? 'sent' : 'failed', sent_at: ok ? new Date().toISOString() : null })
            .eq('id', row.id);
        }
      }
    }
    return prepared;
  } catch (err) {
    console.error('prepareFitAlerts failed', err);
    return 0;
  }
}
