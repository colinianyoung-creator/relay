import { useState } from 'react';
import { Check, Copy, ExternalLink, Truck } from 'lucide-react';
import { COURIER_LINKS, hasAffiliateCourierLink } from '@/lib/courierLinks';
import type { MyOrder } from '@/lib/supabaseData';

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      aria-label={label}
      onClick={() => {
        navigator.clipboard
          ?.writeText(text)
          .then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          })
          .catch(() => setCopied(false));
      }}
      className="inline-flex items-center gap-1 rounded-full border border-[var(--color-line)] px-2 py-0.5 text-[10px] font-medium text-[var(--color-ink-soft)] hover:border-[var(--color-ink)] hover:text-[var(--color-ink)]"
    >
      {copied ? <Check size={10} aria-hidden="true" /> : <Copy size={10} aria-hidden="true" />}
      {copied ? 'Copied' : 'Copy'}
    </button>
  );
}

/**
 * For a paid order that isn't local collection: where to get courier quotes.
 * Relay doesn't book or insure anything, so this is only links plus the two
 * places a driver needs. Shown to buyer and seller; the postcode comes from
 * the order's own shipping address, which only those two can see.
 */
export function ArrangeDeliveryCard({ order }: { order: MyOrder }) {
  const postcode = order.shippingAddress?.postal_code ?? null;
  const area = [order.location, order.country].filter(Boolean).join(', ');
  const anyAffiliate = hasAffiliateCourierLink();

  return (
    <div className="mb-3 rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-3">
      <p className="flex items-center gap-1.5 font-medium text-[var(--color-ink)]">
        <Truck size={13} aria-hidden="true" /> Arrange delivery
      </p>
      <p className="mt-1 text-[var(--color-ink-soft)]">
        {order.role === 'buyer'
          ? 'Agree with the seller who books the courier, then compare quotes below.'
          : 'Agree with the buyer who books the courier, then compare quotes below. Once it is collected, add the tracking reference and mark the order as shipped.'}
      </p>

      <dl className="mt-2 grid gap-1.5 sm:grid-cols-2">
        <div>
          <dt className="text-[10px] font-medium uppercase tracking-wide text-[var(--color-ink-soft)]">Collect from</dt>
          <dd className="mt-0.5 text-[var(--color-ink)]">
            {area || 'Area not listed'}
            <span className="block text-[10px] text-[var(--color-ink-soft)]">
              {order.role === 'seller'
                ? 'Send the buyer your full collection address and postcode in Messages.'
                : 'The seller will share the exact address and postcode in Messages.'}
            </span>
          </dd>
        </div>
        <div>
          <dt className="text-[10px] font-medium uppercase tracking-wide text-[var(--color-ink-soft)]">Deliver to</dt>
          <dd className="mt-0.5 text-[var(--color-ink)]">
            {postcode ? (
              <span className="inline-flex items-center gap-2">
                <span className="font-medium">{postcode}</span>
                <CopyButton text={postcode} label="Copy delivery postcode" />
              </span>
            ) : (
              'Address not available yet. Refresh in a moment.'
            )}
          </dd>
        </div>
      </dl>

      <ul className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        {COURIER_LINKS.map((l) => (
          <li key={l.id}>
            <a
              href={l.url}
              target="_blank"
              rel={l.affiliate ? 'sponsored noopener noreferrer' : 'noopener noreferrer'}
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-ink)] px-3 py-1.5 text-xs font-medium text-white hover:bg-black"
            >
              {l.label}
              <ExternalLink size={11} aria-hidden="true" />
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </li>
        ))}
      </ul>

      <p className="mt-3 text-[10px] leading-relaxed text-[var(--color-ink-soft)]">
        Relay only introduces buyers and sellers. Whoever books the courier arranges and pays them directly, and
        should check what transit cover that courier includes. {anyAffiliate ? 'Some of these links are affiliate links, so Relay may earn a commission.' : 'Relay earns nothing from these links.'}
      </p>
    </div>
  );
}
