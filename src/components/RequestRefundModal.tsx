import { useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Loader2, CheckCircle2 } from 'lucide-react';
import { requestRefund } from '@/lib/supabaseData';
import { formatPriceExact } from '@/lib/format';
import type { Currency } from '@/types';
import { useModalA11y } from '@/lib/useModalA11y';

const REASONS = [
  'Item not as described',
  'Item never arrived/collected',
  'Item damaged',
  'Changed my mind',
  'Other',
];

export function RequestRefundModal({
  orderId,
  title,
  amount,
  currency,
  onClose,
  onSubmitted,
}: {
  orderId: string;
  title: string;
  amount: number;
  currency: Currency;
  onClose: () => void;
  onSubmitted: () => void;
}) {
  const [reason, setReason] = useState(REASONS[0]);
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  // Two steps: fill in the reason, then review and explicitly confirm.
  const [step, setStep] = useState<'details' | 'review'>('details');
  const containerRef = useModalA11y(onClose);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (step === 'details') {
      setStep('review');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await requestRefund(orderId, reason, details);
      setSubmitted(true);
      onSubmitted();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't submit that request — try again in a moment.");
    } finally {
      setSubmitting(false);
    }
  }

  return createPortal(
    <div
      ref={containerRef}
      tabIndex={-1}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="request-refund-title"
        className="w-full max-w-sm rounded-2xl bg-[var(--color-paper-raised)] p-6 shadow-xl"
      >
        <div className="mb-5 flex items-center justify-between">
          <h2 id="request-refund-title" className="text-xl">Request a refund</h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="text-[var(--color-ink-soft)] hover:text-[var(--color-ink)]"
          >
            <X size={18} />
          </button>
        </div>

        {submitted ? (
          <div className="flex flex-col items-center gap-3 py-4 text-center">
            <CheckCircle2 className="text-[var(--color-moss-dark)]" size={32} />
            <p className="text-sm text-[var(--color-ink-soft)]">
              Sent — the seller can approve or decline it from their Orders tab.
            </p>
            <button
              onClick={onClose}
              className="mt-2 rounded-full bg-[var(--color-ink)] px-4 py-2 text-sm font-medium text-white hover:bg-black"
            >
              Close
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {step === 'review' ? (
              <div className="space-y-3 text-sm">
                <p className="text-[var(--color-ink-soft)]">Please check this before you send it:</p>
                <div className="rounded-xl bg-[var(--color-paper)] p-3.5">
                  <p className="font-medium">{title}</p>
                  <p className="mt-1 text-[var(--color-ink-soft)]">
                    Full refund of <span className="font-medium text-[var(--color-ink)]">{formatPriceExact(amount, currency)}</span>
                  </p>
                  <p className="mt-1 text-[var(--color-ink-soft)]">Reason: {reason}</p>
                  {details && <p className="mt-1 text-[var(--color-ink-soft)]">"{details}"</p>}
                </div>
                <p className="text-xs text-[var(--color-ink-soft)]">
                  The seller will be emailed and asked to approve or decline. Nothing is refunded until
                  they approve. If they decline, or don't respond within 5 days, you can escalate it to
                  Relay.
                </p>
              </div>
            ) : (
            <>
            <div>
              <label htmlFor="refund-reason" className="mb-1 block text-xs text-[var(--color-ink-soft)]">Reason</label>
              <select
                id="refund-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-paper)] px-3.5 py-2 text-sm outline-none focus:border-[var(--color-ink-soft)]"
              >
                {REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="refund-details" className="mb-1 block text-xs text-[var(--color-ink-soft)]">
                Details (optional)
              </label>
              <textarea
                id="refund-details"
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                rows={3}
                className="w-full resize-none rounded-xl border border-[var(--color-line)] bg-[var(--color-paper)] p-3 text-sm outline-none focus:border-[var(--color-ink-soft)]"
              />
            </div>
            </>
            )}

            {error && <p role="alert" className="text-sm text-[var(--color-brand-dark)]">{error}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-[var(--color-ink)] px-4 py-2.5 text-sm font-medium text-white hover:bg-black disabled:opacity-60"
            >
              {submitting && <Loader2 size={15} className="animate-spin" />}
              {step === 'details' ? 'Review request' : 'Confirm and send request'}
            </button>
            {step === 'review' && (
              <button
                type="button"
                onClick={() => setStep('details')}
                disabled={submitting}
                className="w-full text-center text-sm text-[var(--color-ink-soft)] hover:text-[var(--color-ink)]"
              >
                Back
              </button>
            )}
          </form>
        )}
      </div>
    </div>,
    document.body,
  );
}
