// The one place that decides when a refund request keeps money held, and when
// a buyer may take an unanswered request to Relay. The day counts are mirrored
// in src/lib/refundWindow.ts for what the app shows — keep the two in step.
export const SELLER_REPLY_DAYS = 5;
export const ESCALATE_AFTER_DECLINE_DAYS = 7;
export const RETURN_CONFIRM_DAYS = 14;

const DAY_MS = 24 * 60 * 60 * 1000;
const olderThan = (iso: string, days: number, now: number) => now - new Date(iso).getTime() >= days * DAY_MS;

export interface RefundForHold {
  status: string;
  updated_at: string;
}

/**
 * Why a payout must not happen yet, or null if it may. `automatic` is true for
 * the timed releases; a buyer confirming receipt after a decline is accepting
 * it, so the post-decline hold doesn't apply to them.
 */
export function refundHoldReason(refund: RefundForHold | null, automatic: boolean, now = Date.now()): string | null {
  if (!refund) return null;
  switch (refund.status) {
    case 'pending':
      return 'This order has a pending refund request — resolve that first.';
    case 'escalated':
      return 'Relay is reviewing a refund request on this order, so the payment is on hold.';
    case 'failed':
      return "A refund on this order didn't go through, so the payment is on hold until Relay sorts it out.";
    case 'declined':
      // updated_at is when the seller declined.
      return automatic && !olderThan(refund.updated_at, ESCALATE_AFTER_DECLINE_DAYS, now)
        ? 'The buyer still has time to ask Relay to review the declined refund.'
        : null;
    default:
      return null;
  }
}

/**
 * Whether a still-pending request has gone unanswered long enough to escalate.
 * While a requested return hasn't been posted, it's the buyer's turn, not the
 * seller's.
 */
export function canEscalatePending(
  requestedAt: string,
  ret: { shipped_at: string | null; received_at: string | null } | null,
  now = Date.now(),
): boolean {
  if (!ret) return olderThan(requestedAt, SELLER_REPLY_DAYS, now);
  if (ret.received_at) return olderThan(ret.received_at, SELLER_REPLY_DAYS, now);
  if (ret.shipped_at) return olderThan(ret.shipped_at, RETURN_CONFIRM_DAYS, now);
  return false;
}
