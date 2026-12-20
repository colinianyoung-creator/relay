import { Link } from 'react-router-dom';
import { Search, MessageCircle, Handshake, HeartHandshake } from 'lucide-react';

const steps = [
  {
    icon: Search,
    title: 'Search by fit, not just photos',
    body: 'Filter by sport, seat width, camber, frame size and condition — built for equipment that has to actually fit, not just look right in a thumbnail.',
  },
  {
    icon: MessageCircle,
    title: 'Message the seller, or make an offer',
    body: "Ask questions and arrange a viewing directly, or send a structured offer the seller can accept, decline or counter.",
  },
  {
    icon: Handshake,
    title: 'Pay securely, all in one place',
    body: "Once a price is agreed — asking price, an accepted offer, or a seller-sent invoice — you pay in-app via Stripe. Relay never sees your card details; Stripe holds the payment in Relay's own account until you confirm receipt (or, if you don't respond, until 14 days after the seller marks it shipped), then releases it to the seller. Every seller of a priced item has set up payouts first, so every sale is protected. Kit is often bulky, so delivery is flexible: collect in person and scan the seller's handover code, or send by courier or freight with a tracking reference, and the payment is released 48 hours after it's marked delivered unless a refund request or dispute is open.",
  },
];

export function HowItWorks() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <p className="mb-3 text-sm font-medium uppercase tracking-[0.14em] text-[var(--color-brand)]">
        How Relay works
      </p>
      <h1 className="text-4xl">A better home for kit that's outgrown its owner.</h1>
      <p className="mt-4 text-[15px] text-[var(--color-ink-soft)]">
        Sports wheelchairs, handcycles and running blades are expensive, sized to the athlete,
        and traded today mostly through Facebook groups and word of mouth. Relay is a
        dedicated, searchable home for that — free to browse, and free to list if you're donating.
      </p>

      <div className="mt-12 space-y-8">
        {steps.map((step, i) => (
          <div key={step.title} className="flex gap-5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--color-brand-soft)] text-[var(--color-brand-dark)]">
              <step.icon size={19} />
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-[var(--color-ink-soft)]">
                Step {i + 1}
              </p>
              <h2 className="mt-1 text-lg">{step.title}</h2>
              <p className="mt-1 text-[15px] text-[var(--color-ink-soft)]">{step.body}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-14 flex items-start gap-4 rounded-2xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-6">
        <HeartHandshake size={28} className="shrink-0 text-[var(--color-moss-dark)]" />
        <div>
          <h2 className="text-lg">Built with clubs, not just for them</h2>
          <p className="mt-1 text-[15px] text-[var(--color-ink-soft)]">
            Relay grew out of watching clubs trade kit informally through Facebook groups.
            We'd love to partner with your club or governing body to help members list
            outgrown or spare equipment properly — get in touch.
          </p>
        </div>
      </div>

      <Link
        to="/"
        className="mt-10 inline-flex rounded-full bg-[var(--color-ink)] px-5 py-2.5 text-sm font-medium text-white hover:bg-black"
      >
        Browse equipment
      </Link>
    </div>
  );
}
