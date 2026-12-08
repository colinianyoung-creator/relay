// Stripe dispute statuses that mean the money stayed with us: the dispute was
// decided in the seller's favour, or an early warning closed without becoming
// one. Everything else (open, lost, or anything new from Stripe) holds.
const CLEARED_DISPUTE_STATUSES = ['won', 'warning_closed'];

export function disputeBlocksPayout(status: string | null): boolean {
  return !!status && !CLEARED_DISPUTE_STATUSES.includes(status);
}

/** The same rule as a PostgREST .or() filter on orders. */
export const NO_BLOCKING_DISPUTE_FILTER = `dispute_status.is.null,dispute_status.in.(${CLEARED_DISPUTE_STATUSES.join(',')})`;
