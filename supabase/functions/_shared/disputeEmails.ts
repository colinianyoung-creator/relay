// Tells the seller and Relay's admins when a card dispute opens or closes.
// Built on notifyUser, so a failed email never fails the Stripe webhook.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { escapeHtml, formatMoney } from './email.ts';
import { notifyUser } from './notify.ts';

export interface DisputedOrder {
  id: string;
  seller_id: string;
  transfer_status: string | null;
}

export interface DisputeDetails {
  status: string;
  reason: string;
  /** Minor units, as Stripe sends it. */
  amount: number;
  currency: string;
  evidenceDueBy: number | null;
}

export async function notifyDispute(
  supabase: ReturnType<typeof createClient>,
  order: DisputedOrder,
  dispute: DisputeDetails,
  closed: boolean,
): Promise<void> {
  const amount = formatMoney(dispute.amount / 100, dispute.currency.toUpperCase());
  const paidOut = order.transfer_status === 'released';
  const cleared = dispute.status === 'won' || dispute.status === 'warning_closed';
  const lost = dispute.status === 'lost';

  let sellerSubject: string;
  let sellerBody: string;
  if (!closed) {
    sellerSubject = `A buyer's payment for one of your sales is disputed (${amount})`;
    sellerBody =
      `<p>The buyer has disputed a ${amount} payment with their card provider or bank.` +
      (paidOut ? ' Your payment for this order has already been sent.' : ' Your payment for this order is on hold while the dispute is open.') +
      '</p><p>Please email help@relayadaptive.com with anything that shows what happened: proof of postage or delivery, ' +
      'tracking, photos and your messages with the buyer. There is a deadline, so send it as soon as you can.</p>';
  } else if (cleared) {
    sellerSubject = `Card dispute closed in your favour (${amount})`;
    sellerBody =
      `<p>The dispute over a ${amount} payment on one of your sales has closed and the payment stands.` +
      (paidOut ? '' : ' The usual payout rules apply again.') +
      '</p>';
  } else if (lost) {
    sellerSubject = `Card dispute lost (${amount})`;
    sellerBody =
      `<p>The card provider decided the dispute over a ${amount} payment on one of your sales in the buyer's favour.` +
      (paidOut ? ' Relay will be in touch about the payment already sent to you.' : ' The payment will not be released to you.') +
      '</p>';
  } else {
    sellerSubject = `Card dispute closed (${amount})`;
    sellerBody = `<p>The dispute over a ${amount} payment on one of your sales has closed. Email help@relayadaptive.com if you have questions.</p>`;
  }
  await notifyUser(supabase, order.seller_id, sellerSubject, sellerBody);

  const due = dispute.evidenceDueBy
    ? new Date(dispute.evidenceDueBy * 1000).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'Europe/London',
      })
    : null;
  const adminSubject = closed
    ? `Card dispute closed: ${dispute.status} (${amount})`
    : `Action needed: card dispute opened (${amount})`;
  const adminBody =
    `<p>Order ${escapeHtml(order.id)}. Reason given: ${escapeHtml(dispute.reason)}. Status: ${escapeHtml(dispute.status)}. ` +
    `Seller payment: ${paidOut ? 'already sent' : 'not sent'}.</p>` +
    (!closed
      ? `<p>Respond in the Stripe Dashboard under Disputes${due ? ` by <strong>${due}</strong>` : ''}. The seller has been asked to send evidence to help@relayadaptive.com.</p>`
      : '');

  const { data: admins, error } = await supabase.from('profiles').select('id').eq('is_admin', true);
  if (error) console.error('Could not load admins for dispute email', error);
  for (const admin of admins ?? []) {
    await notifyUser(supabase, admin.id, adminSubject, adminBody, { label: 'Open orders', path: '/admin/orders' });
  }
}
