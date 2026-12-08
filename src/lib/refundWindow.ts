// A buyer can request a refund at any time while their payment is still being
// held, and for REFUND_WINDOW_DAYS after it's released to the seller. After
// release the seller has the money, so it gets harder to reverse the longer
// it's been. Must match REFUND_WINDOW_DAYS in
// supabase/functions/request-refund/index.ts, which is what enforces it.
export const REFUND_WINDOW_DAYS = 30;

/** When the refund window closes, or null if it isn't running (funds still held, or no release date recorded). */
export function refundWindowEnd(order: {
  transferStatus: 'pending' | 'released' | 'refunded';
  transferReleasedAt: string | null;
}): Date | null {
  if (order.transferStatus !== 'released' || !order.transferReleasedAt) return null;
  const end = new Date(order.transferReleasedAt);
  end.setDate(end.getDate() + REFUND_WINDOW_DAYS);
  return end;
}

// Mirrors supabase/functions/_shared/refundHold.ts, which is what enforces
// these — keep the two in step.
export const SELLER_REPLY_DAYS = 5;
export const ESCALATE_AFTER_DECLINE_DAYS = 7;
const RETURN_CONFIRM_DAYS = 14;

const addDays = (iso: string, days: number) => new Date(new Date(iso).getTime() + days * 86_400_000);

/** When a still-pending request can be escalated, or null while it's the buyer's turn to send the item back. */
export function pendingEscalationDate(order: {
  refundRequestedAt: string | null;
  returnRequested: boolean;
  returnShippedAt: string | null;
  returnReceivedAt: string | null;
}): Date | null {
  if (!order.returnRequested) {
    return order.refundRequestedAt ? addDays(order.refundRequestedAt, SELLER_REPLY_DAYS) : null;
  }
  if (order.returnReceivedAt) return addDays(order.returnReceivedAt, SELLER_REPLY_DAYS);
  if (order.returnShippedAt) return addDays(order.returnShippedAt, RETURN_CONFIRM_DAYS);
  return null;
}

/** Until when a declined request keeps the automatic payout on hold. */
export function declineHoldEnd(order: { refundUpdatedAt: string | null }): Date | null {
  return order.refundUpdatedAt ? addDays(order.refundUpdatedAt, ESCALATE_AFTER_DECLINE_DAYS) : null;
}
