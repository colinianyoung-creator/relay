import { LegalDraftNotice } from '@/components/LegalDraftNotice';
import { LISTING_FEE_GBP } from '@/lib/supabaseData';

// Kept in sync by hand with PLATFORM_FEE_PERCENT in
// supabase/functions/create-purchase-checkout/index.ts — update both if this changes.
const PLATFORM_FEE_PERCENT = 5;

const SECTIONS: { title: string; body: React.ReactNode }[] = [
  {
    title: '1. What Relay is',
    body: (
      <>
        <p>
          Relay is an online marketplace that connects people buying and selling adaptive sports
          and active equipment. When you list, buy or sell through Relay, the contract of sale is between
          you and the other member — <strong>Relay is not a party to that sale</strong>, does not
          own, inspect, or guarantee any item listed, and is not a manufacturer or retailer of the
          equipment on the platform.
        </p>
        <p className="mt-3">
          Relay's role is to host listings, help buyers and sellers find each other, provide
          optional in-app messaging and payment tools, and take a fee for that service as set out
          below.
        </p>
      </>
    ),
  },
  {
    title: '2. Accounts and eligibility',
    body: (
      <p>
        You must be at least 18 years old and able to form a binding contract to buy or sell on
        Relay. By creating an account you confirm you meet this and accept these terms. You're responsible for the accuracy of your account and listing information and
        for keeping your login credentials secure. One account per person — accounts are not
        transferable.
      </p>
    ),
  },
  {
    title: '3. Listings',
    body: (
      <>
        <p>
          Sellers must describe items accurately, including condition, dimensions, and any
          damage or safety-relevant defects. Photos should be of the actual item where
          reasonably possible, and must not contain any people, including children — photos are
          checked automatically at upload and a photo that appears to show a minor will be
          rejected. Relay may remove a listing, or ask a seller to amend it, at any
          time — including in response to a safety report — without that being an admission the
          listing was actually unlawful or unsafe.
        </p>
        <p className="mt-3">
          Every listing includes a declaration, which Relay records, that you (or your club) are
          the sole legal owner of the equipment and that it isn't any of the prohibited items
          below. Making a false declaration breaches these terms.
        </p>
        <p className="mt-3">You may not list:</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Items you don't own or aren't authorised to sell</li>
          <li>Stolen or counterfeit equipment</li>
          <li>
            Equipment that is NHS, local council, leased (including through Motability) or loaned
            charity property, or that you don't solely and legally own
          </li>
          <li>
            Frames that have been structurally re-welded or remanufactured, which can make them
            unsafe and may invalidate the manufacturer's conformity marking
          </li>
          <li>
            Prescription-only or clinical medical devices, such as oxygen concentrators and CPAP
            machines
          </li>
          <li>
            Powered wheelchairs and mobility scooters, which are often NHS-supplied, leased, or
            regulated as medical devices (add-on power units and trikes for sport are separate)
          </li>
          <li>Equipment subject to an active MHRA or manufacturer safety recall</li>
          <li>Equipment with a known safety defect that isn't clearly disclosed in the listing</li>
          <li>Anything unrelated to adaptive sports, active or mobility equipment</li>
          <li>Items whose sale would breach export, sanctions, or other applicable law</li>
        </ul>
      </>
    ),
  },
  {
    title: '4. Fees',
    body: (
      <>
        <p>
          Publishing a for-sale listing (i.e. anything with a price, not marked free/donation)
          costs a flat <strong>£{LISTING_FEE_GBP}</strong>, charged once via Stripe Checkout when
          you create the listing. Free/donation listings and club gear lots are not charged.
        </p>
        <p className="mt-3">
          <strong>Launch offer.</strong> The first 100 sellers to use the code RELAY100 each get one
          listing without the £{LISTING_FEE_GBP} fee. One claim per person. Commission and other
          fees still apply. We may end the offer at any time for people who haven't claimed it.
        </p>
        <p className="mt-3">
          If a seller has payouts enabled and a buyer pays through Relay's in-app checkout, Relay
          takes a <strong>{PLATFORM_FEE_PERCENT}% commission</strong> on the sale price (capped at
          £150 per sale), deducted from the seller's payout.
        </p>
        <p className="mt-3">
          Buyers who pay through Relay's checkout also pay a{' '}
          <strong>service fee of 2% of the price plus 20p</strong>, shown as a separate line before
          you pay. It covers payment processing and holding your payment until you confirm the item
          has arrived, and is not part of the sale price or shared with the seller.
        </p>
        <p className="mt-3">
          The listing fee is non-refundable except where required by law or at Relay's discretion.
          If an order is refunded, the buyer is refunded in full, including the service fee.
        </p>
      </>
    ),
  },
  {
    title: '5. Payment',
    body: (
      <>
        <p>
          Where a seller has completed payouts setup, buyers may pay in-app via Stripe Checkout.
          Relay never sees or stores your card details. Your payment is processed by Stripe and
          held in Relay's own Stripe account (not the seller's, and not a separate escrow). This
          hold exists to reduce the risk of a buyer paying for an item that's never sent.
        </p>
        <p className="mt-3">
          The payment (minus Relay's commission) is transferred to the seller's own connected
          Stripe account at the earliest of:
        </p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>the buyer confirming receipt, including by scanning the seller's handover code</li>
          <li>
            48 hours after the seller marks a courier or freight order as delivered, giving a
            tracking reference
          </li>
          <li>14 days after the seller marks the order as shipped</li>
        </ul>
        <p className="mt-3">
          The 48-hour and 14-day releases happen without the buyer doing anything, so if something
          is wrong, request a refund before then. A refund request or a card dispute can keep the
          payment on hold (see section 7).
        </p>
        <p className="mt-3">
          All payments for priced items are made through Relay's checkout, so both sides are
          covered by the hold described above. Relay can't protect, and is not responsible for,
          any payment made outside its checkout — please don't agree to pay or be paid off-site.
        </p>
      </>
    ),
  },
  {
    title: '6. Delivery, collection and shipping',
    body: (
      <p>
        Buyers and sellers arrange collection or shipping between themselves. If a listing ships
        internationally, the buyer is responsible for any customs duties, import taxes, or
        freight costs unless the seller states otherwise in the listing. Relay is not a party to,
        and has no liability for, any shipping arrangement.
      </p>
    ),
  },
  {
    title: '7. Cancellations, returns and disputes',
    body: (
      <>
        <p>
          A buyer can request a refund through Relay at any time while the payment is still being
          held, and for 30 days after it has been released to the seller. The seller can approve
          it, decline it, or ask for the item to be returned first. If the seller declines, or
          hasn't responded within 5 days, the buyer can escalate the request to Relay.
        </p>
        <p className="mt-3">
          A payment still being held isn't released automatically while a request is open or
          under review, or for 7 days after a decline. A buyer who confirms receipt after a
          decline releases the payment straight away.
        </p>
        <p className="mt-3">
          When a request is escalated, Relay reviews it and decides whether to refund the buyer.
          Relay may also refund an order without a request, for example where the item is never
          sent. By selling through Relay's checkout, you agree that Relay can make these refunds,
          including by taking back a payment already transferred to your Stripe account. Where
          the money has already left that account, Relay may not be able to complete a refund.
        </p>
        <p className="mt-3">
          Relay's decision settles what happens to the payment through Relay. It doesn't affect
          your legal rights, including your right to go to court or to dispute a charge with your
          card provider or bank.
        </p>
        <p className="mt-3">
          Separately from that, many sales on Relay are private sales between individuals.
          Statutory rights to cancel or return within a set period generally apply only where a
          seller is acting in the course of a business, not as a private individual selling their
          own equipment. Sellers acting in the course of business must comply with applicable
          consumer law in their and the buyer's jurisdiction, including pre-contract information
          and cancellation rights.
        </p>
        <p className="mt-3">
          If a payment is disputed with a card provider or bank (a chargeback), that provider
          decides the outcome. Relay will cooperate with Stripe's dispute process, and a payment
          still being held stays on hold while the dispute is open. If it's decided in the
          seller's favour, the release rules in section 5 apply again; if not, the payment isn't
          released to the seller. We'd rather you never need any of this — message first, and be
          precise about condition before you pay.
        </p>
      </>
    ),
  },
  {
    title: '8. Offers and custom orders',
    body: (
      <p>
        Buyers and sellers can make, counter, accept or decline offers, and sellers can send a
        custom order. Neither an accepted offer nor a custom order reserves the item or charges
        anyone. The sale is made when the buyer pays. Until then either side may change their
        mind, and the item may sell to someone else.
      </p>
    ),
  },
  {
    title: '9. Messages, reviews and reports',
    body: (
      <>
        <p>
          Be honest and respectful. Don't harass, discriminate, send spam, ask anyone to pay
          outside Relay, or post other people's personal details. Reviews must reflect a real
          order.
        </p>
        <p className="mt-3">
          You can report a listing that breaks these terms. We may remove content or suspend
          accounts that break these rules; email help@relayadaptive.com if you think we got it
          wrong.
        </p>
      </>
    ),
  },
  {
    title: '10. Your content',
    body: (
      <p>
        You keep ownership of your photos and text. You give Relay a free, non-exclusive,
        worldwide licence to host, resize and display them only to show your listing and profile,
        including in emails and link previews about them. We won't use them to promote Relay. The
        licence ends when you delete them, except where we need a record for an order or a legal
        duty.
      </p>
    ),
  },
  {
    title: '11. Seller payouts',
    body: (
      <p>
        Accepting in-app payment requires completing identity and bank verification directly
        with Stripe, our payment processor. Relay does not control, and is not responsible for,
        Stripe's decision to approve, restrict, or close a Connect account.
      </p>
    ),
  },
  {
    title: '12. Account suspension',
    body: (
      <p>
        Relay may suspend or close an account that breaches these terms, misuses the platform, or
        poses a safety or legal risk to other members. Where reasonably possible we'll explain
        why.
      </p>
    ),
  },
  {
    title: '13. Liability',
    body: (
      <p>
        Relay is an introductory peer-to-peer marketplace and payment facilitator, and provides
        it "as is." Relay doesn't inspect, test or certify any equipment. To the fullest extent
        permitted by law, Relay isn't liable for the condition, safety, legality, or accuracy of
        any listing, for structural failure of equipment, damage in transit, or injury arising
        from equipment bought or sold through the marketplace, for the conduct of any buyer or
        seller, or for losses arising from a transaction between members. Nothing in
        these terms excludes liability that can't be excluded by law (for example, for fraud, or
        death or personal injury caused by our own negligence).
      </p>
    ),
  },
  {
    title: '14. Changes to these terms',
    body: (
      <p>
        We may update these terms as Relay's features change. Material changes will be flagged
        on this page; continuing to use Relay after a change means you accept the update.
      </p>
    ),
  },
  {
    title: '15. Governing law',
    body: (
      <p>
        These terms are governed by the law of England and Wales, without prejudice to any
        mandatory consumer-protection rights you have under the law of your own country of
        residence.
      </p>
    ),
  },
  {
    title: '16. Contact',
    body: <p>Questions about these terms: help@relayadaptive.com</p>,
  },
];

export function Terms() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
      <p className="mb-3 text-sm font-medium uppercase tracking-[0.14em] text-[var(--color-brand)]">
        Legal
      </p>
      <h1 className="text-4xl">Terms of Service</h1>
      <p className="mt-3 text-sm text-[var(--color-ink-soft)]">Last updated: draft, unpublished.</p>

      <div className="mt-8">
        <LegalDraftNotice />
      </div>

      <div className="space-y-8 text-[15px] leading-relaxed text-[var(--color-ink)]">
        {SECTIONS.map((s) => (
          <section key={s.title}>
            <h2 className="mb-2 text-lg">{s.title}</h2>
            <div className="text-[var(--color-ink-soft)]">{s.body}</div>
          </section>
        ))}
      </div>
    </div>
  );
}
