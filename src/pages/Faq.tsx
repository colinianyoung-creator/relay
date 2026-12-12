import { Children, isValidElement, useEffect, useId, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronDown } from 'lucide-react';
import { LegalDraftNotice } from '@/components/LegalDraftNotice';
import { LISTING_FEE_GBP } from '@/lib/supabaseData';
import { PLATFORM_FEE_CAP_GBP, PLATFORM_FEE_PERCENT } from '@/lib/fees';
import { POWER_AIDS_ENABLED } from '@/types';
import { SearchBox } from '@/components/SearchBox';
import { matchScore, matches, rankSuggestions } from '@/lib/search';


interface FaqEntry {
  question: string;
  answer: React.ReactNode;
}

interface FaqSection {
  id: string;
  title: string;
  entries: FaqEntry[];
}

// The last three sections (tax, prohibited items, liability) are the legal
// ones. The tax wording is hedged on purpose: UK treatment turns on HMRC's
// "badges of trade" test, not on who the seller is, and clubs are taxed
// differently from individuals, so it never promises a category of seller
// "zero tax". Sources, checked 2026-11-29 (re-check each April):
//  - gov.uk/capital-gains-tax-personal-possessions (CGT only on possessions
//    sold for £6,000+; assets with a life of 50 years or less are exempt)
//  - gov.uk/government/publications/selling-online-and-paying-taxes and
//    gov.uk/guidance/tax-free-allowances-on-property-and-trading-income
//    (£1,000 trading allowance; selling unwanted possessions isn't trading)
//  - gov.uk/guidance/check-if-you-need-to-register-as-a-digital-platform-operator
//    and /selling-goods-or-services-on-a-digital-platform (platform reporting
//    skips sellers with fewer than 30 sales of goods and about €2,000 or less)
//  - gov.uk/tax-relief-cascs (a CASC is treated as a company for tax)
const SECTIONS: FaqSection[] = [
  {
    id: 'buying',
    title: 'Buying',
    entries: [
      {
        question: 'How do I know a chair or handcycle will fit me?',
        answer: (
          <p>
            Sellers add measurements where they can — seat width and depth, weight capacity, and
            the user height and weight the item suits. Use <strong>Set my size</strong> on the
            browse page to filter to kit that matches, and listings that look like a fit are
            flagged. Matching allows a bit of leeway rather than demanding an exact number, and
            your size is only used to filter and flag — it's never shown publicly.
          </p>
        ),
      },
      {
        question: 'Can I offer less than the asking price?',
        answer: (
          <p>
            Yes. Send an offer from the listing and the seller can accept, decline or counter it.
            Once a price is agreed you pay in the app, the same as buying at the asking price.
          </p>
        ),
      },
      {
        question: 'Can I ask the seller questions before I buy?',
        answer: (
          <p>
            Yes — message them from the listing. Conversations live in the Messages tab of your
            account, and you can archive any you're finished with.
          </p>
        ),
      },
    ],
  },
  {
    id: 'selling',
    title: 'Selling',
    entries: [
      {
        question: 'What does it cost to list something?',
        answer: (
          <p>
            Listing anything with a price costs a flat <strong>£{LISTING_FEE_GBP}</strong>, paid
            once when you publish, whatever the price. Free and donation listings, and club gear
            lots, aren't charged a posting fee. Relay occasionally runs promo codes — look out for
            the banner at the top of the site.
          </p>
        ),
      },
      {
        question: 'Why do I need to set up payouts before listing?',
        answer: (
          <p>
            Every priced item is paid for in the app, so before you can publish one you'll
            complete identity and bank verification with Stripe, our payment provider. It takes a
            few minutes and means that when your item sells, the money has somewhere to go. Free
            and donation listings don't need it.
          </p>
        ),
      },
      {
        question: 'Can I change a listing after it is live?',
        answer: (
          <p>
            Yes — edit it from the listing page any time until it sells. Once it's sold it's
            locked, because the buyer paid for what was described at the time.
          </p>
        ),
      },
      {
        question: 'What should my photos look like?',
        answer: (
          <p>
            Real photos of the actual item, clearly showing its condition and any wear. Photos
            mustn't contain people, including children — uploads are checked automatically and one
            that appears to show a person will be rejected.
          </p>
        ),
      },
    ],
  },
  {
    id: 'payments',
    title: 'Payments & fees',
    entries: [
      {
        question: 'Does a buyer pay anything on top of the listed price?',
        answer: (
          <p>
            Yes — a service fee of <strong>2% of the price plus 20p</strong>, shown as its own
            line at checkout before you pay (£20.20 on a £1,000 item). It covers payment
            processing and holding your payment until you confirm the item has arrived. Relay's
            commission is separate and comes out of the seller's side.
          </p>
        ),
      },
      {
        question: "What's Relay's commission?",
        answer: (
          <p>
            <strong>{PLATFORM_FEE_PERCENT}%</strong> of the sale price, capped at{' '}
            <strong>£{PLATFORM_FEE_CAP_GBP}</strong> so a large club gear lot doesn't pay an
            ever-growing cut. It's deducted from the seller's payout when the sale completes.
          </p>
        ),
      },
      {
        question: 'When does the seller get paid?',
        answer: (
          <>
            <p>
              Your payment is held in Relay's own Stripe account, not paid to the seller straight
              away. It's released when:
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>you confirm the item has arrived (paid out immediately), or</li>
              <li>
                48 hours after the seller marks a courier or freight order as delivered, if you
                haven't responded, or
              </li>
              <li>14 days after the seller marks the order as shipped, whichever comes first.</li>
            </ul>
            <p className="mt-2">
              A refund request or a card dispute can hold the payment for longer. Before the 14-day
              release, buyers get a reminder email on day 11.
            </p>
          </>
        ),
      },
      {
        question: 'Is my card information safe?',
        answer: (
          <p>
            Relay never sees or stores your card details — payment is handled entirely by Stripe.
          </p>
        ),
      },
      {
        question: 'Can I pay or be paid outside Relay?',
        answer: (
          <p>
            Please don't. The payment hold, confirm-receipt step and refund process only cover
            payments made through Relay's checkout — Relay can't help with money sent off-site.
          </p>
        ),
      },
    ],
  },
  {
    id: 'delivery',
    title: 'Delivery & collection',
    entries: [
      {
        question: 'How does the item get to me?',
        answer: (
          <p>
            Each seller offers either local collection or courier/parcel for a listing, and you
            see which at checkout. For courier delivery you enter your shipping address on the
            payment step; for collection there's no address, you arrange a pickup time with the
            seller directly. International buyers are responsible for any customs duties, import
            taxes or freight unless the listing says otherwise.
          </p>
        ),
      },
      {
        question: 'What should I do when it arrives?',
        answer: (
          <p>
            Check it against the listing, then confirm receipt from the Orders tab of your account
            — that releases the payment to the seller. If something's wrong, it's simplest to raise
            it <em>before</em> you confirm, while the payment is still held. You can still request
            a refund after confirming, for 30 days after the payment is released.
          </p>
        ),
      },
    ],
  },
  {
    id: 'problems',
    title: 'Refunds & problems',
    entries: [
      {
        question: 'How do I ask for a refund?',
        answer: (
          <>
            <p>
              Open the order in your Orders tab and choose to request a refund, with a reason. The
              seller is emailed and can approve or decline it. Nothing is refunded until they
              approve. A refund returns everything you paid, including the service fee.
            </p>
            <p className="mt-2">
              While your payment is still being held you can ask at any time. Once it's been
              released to the seller you have 30 days to request a refund — after that, message the
              seller directly. After release a refund also depends on the seller still having the
              money, so it's best to raise a problem early.
            </p>
            <p className="mt-2">
              If they decline and you think that's wrong, or they don't respond within 5 days, you
              can escalate to Relay, who review it and either issue the refund or reply with their
              reasoning. The payment isn't released automatically while a request is open or under
              review, or for 7 days after a decline. Relay doesn't guarantee an
              outcome, and these are mostly private sales between individuals, so be precise about
              condition before you pay.
            </p>
          </>
        ),
      },
      {
        question: 'How do I report a listing that looks unsafe or fake?',
        answer: (
          <p>
            Use <strong>Report this listing</strong> on the listing page — choose a reason and add
            details. Relay reviews reports and can remove listings, including stolen, counterfeit
            or recalled equipment.
          </p>
        ),
      },
    ],
  },
  {
    id: 'club-gear',
    title: 'Club gear',
    entries: [
      {
        question: 'What is club gear?',
        answer: (
          <p>
            A way for clubs and organisations to sell several pieces of kit together — a retired
            fleet, say — as one lot. Items can be bought individually or only as part of the lot,
            as the seller chooses. If a buyer wants a set of items at an agreed total, the seller
            sends them an invoice and the buyer pays it in the app like any other order. Club gear
            lots aren't charged the posting fee.
          </p>
        ),
      },
    ],
  },
  {
    id: 'account',
    title: 'Your account',
    entries: [
      {
        question: 'I forgot my password.',
        answer: (
          <p>
            Choose <strong>Sign in</strong>, then <strong>Forgot password?</strong> and enter your
            email — we'll send a link to set a new one.
          </p>
        ),
      },
      {
        question: 'Who can use Relay?',
        answer: (
          <p>
            Anyone aged 18 or over who can form a binding contract. One account per person. The
            full details are in the <Link to="/terms" className="underline hover:text-[var(--color-ink)]">Terms</Link>.
          </p>
        ),
      },
    ],
  },
  {
    id: 'tax',
    title: 'UK tax & HMRC reporting',
    entries: [
      {
        question: 'Do I owe tax if I sell my own used kit?',
        answer: (
          <>
            <p>
              Normally no. Selling equipment you bought for yourself and have used is treated as
              disposing of a personal possession, not running a business:
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>
                <strong>Income Tax:</strong> not charged on selling unwanted possessions, and the
                sale doesn't count towards the £1,000 trading allowance.
              </li>
              <li>
                <strong>Capital Gains Tax:</strong> only applies to personal possessions sold for
                £6,000 or more, and items with a useful life of 50 years or less, which covers
                sports equipment and machinery, are exempt anyway.
              </li>
              <li>
                <strong>VAT:</strong> you only charge VAT if you're VAT-registered for a business.
              </li>
            </ul>
          </>
        ),
      },
      {
        question: 'What about sports clubs clearing old kit?',
        answer: (
          <p>
            A non-profit club selling off its own old equipment is usually not trading either, but
            clubs are taxed differently from individuals. Many are treated like companies for tax,
            and a registered Community Amateur Sports Club has its own rules. If your club has any
            tax or VAT registration, check with whoever does its accounts before listing.
          </p>
        ),
      },
      {
        question: 'Will Relay report my sales to HMRC?',
        answer: (
          <>
            <p>
              UK rules require online platforms to collect seller details and report sellers who
              make 30 or more sales, or receive about £1,700 (€2,000), in a calendar year.
            </p>
            <p className="mt-2">
              This is an administrative check, <strong>not a tax bill</strong>. Being reported
              doesn't mean you owe anything, and most casual sellers of their own kit will never
              reach it. The "private individual / non-profit club" or "commercial trader" choice
              you make when you list is what feeds it, so pick whichever honestly describes you.
              It doesn't change your fees.
            </p>
          </>
        ),
      },
      {
        question: 'When does it count as trading?',
        answer: (
          <>
            <p>
              HMRC looks at the shape of the activity (its "badges of trade" test), not who the
              seller is. It points towards trading if you:
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>buy items specifically to resell at a profit,</li>
              <li>do it repeatedly and regularly rather than as one-off disposals,</li>
              <li>recondition items to increase their resale value, or</li>
              <li>run it in an organised, business-like way.</li>
            </ul>
            <p className="mt-2">
              If you're a commercial trader or refurbisher, tax is due on your profit once your
              trading income for the tax year goes over the £1,000 trading allowance, and you may
              also need to register for VAT as your turnover grows.
            </p>
          </>
        ),
      },
      {
        question: 'What is VAT relief for disabled buyers?',
        answer: (
          <p>
            Some items designed solely for use by a disabled person can be sold VAT-free to a
            chronically sick or disabled buyer for their own personal use, under HMRC's disability
            relief. It only applies when the seller is a VAT-registered commercial trader. Those
            sellers can mark eligible items, and eligible buyers then make a written declaration at
            checkout, which is recorded on the order for the seller's VAT records. The price you
            pay is the listed price.
          </p>
        ),
      },
      {
        question: 'Where can I get a definitive answer for my situation?',
        answer: (
          <p>
            This is general information, not tax advice, and Relay can't assess individual
            circumstances. For anything beyond a clearly casual sale of your own kit, see{' '}
            <a
              href="https://www.gov.uk/guidance/tax-free-allowances-on-property-and-trading-income"
              target="_blank"
              rel="noreferrer"
              className="underline hover:text-[var(--color-ink)]"
            >
              gov.uk's guidance on the trading allowance
              <span className="sr-only"> (opens in a new tab)</span>
            </a>{' '}
            or speak to an accountant.
          </p>
        ),
      },
    ],
  },
  {
    id: 'prohibited',
    title: 'Prohibited items',
    entries: [
      {
        question: "What can't be listed on Relay?",
        answer: (
          <>
            <p>You can't list:</p>
            <ol className="mt-2 list-decimal space-y-2 pl-5">
              <li>
                <strong>NHS, local council, leased or charity-loaned equipment.</strong> You must
                be the sole legal owner. That rules out chairs and power aids supplied by the NHS or
                a council, or leased through Motability or a similar scheme. Equipment on loan or
                lease has to go back to whoever it belongs to.
              </li>
              <li>
                <strong>Structurally re-welded or remanufactured frames.</strong> Changing a
                frame's structure can make it unsafe and may invalidate the manufacturer's
                conformity marking (UKCA or CE) and warranty.
              </li>
              <li>
                <strong>Prescription or clinical medical devices,</strong> such as oxygen
                concentrators and CPAP machines.
              </li>
              <li>
                <strong>Powered wheelchairs and mobility scooters.</strong> They are often
                NHS-supplied or leased, and are commonly regulated as medical devices. Add-on
                power units and trikes are a separate category.
              </li>
              <li>
                <strong>Items subject to an active MHRA or manufacturer safety recall.</strong>{' '}
                Check the manufacturer's website and the MHRA's{' '}
                <a
                  href="https://www.gov.uk/drug-device-alerts"
                  target="_blank"
                  rel="noreferrer"
                  className="underline hover:text-[var(--color-ink)]"
                >
                  drug and device alerts
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>{' '}
                before listing.
              </li>
            </ol>
            <p className="mt-2">
              Stolen or counterfeit items and kit with an undisclosed safety defect are also
              banned. See the full list in the{' '}
              <Link to="/terms" className="underline hover:text-[var(--color-ink)]">
                Terms
              </Link>
              .
            </p>
          </>
        ),
      },
      {
        question: 'Why am I asked to confirm a declaration when I list?',
        answer: (
          <p>
            Every listing includes your confirmation that you (or your club) own the equipment
            outright and that it isn't any of the prohibited items above. Relay records when you
            confirm it. A false declaration breaches the Terms, and Relay can remove the listing
            and restrict the account.
          </p>
        ),
      },
      ...(POWER_AIDS_ENABLED
        ? [
      {
        question: 'Can I sell a power add-on or trike unit?',
        answer: (
          <>
            <p>
              Yes, if you own it outright and it isn't one of the prohibited items above. The{' '}
              <strong>power add-ons &amp; trikes</strong> category is for add-on power units,
              power-assist wheels and attach-to-chair trikes, not for powered wheelchairs or
              mobility scooters. A few things to know before you list:
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>
                <strong>Say what it fits:</strong> the make and model, and the chair or frame sizes
                it works with, so buyers can check compatibility.
              </li>
              <li>
                <strong>Batteries:</strong> lithium batteries are classed as dangerous goods for
                transport and many couriers won't carry them. Offer collection, or say clearly how
                the item can travel.
              </li>
              <li>
                <strong>Be exact about the details:</strong> age, battery condition and range, any
                repairs, and whether it has been serviced.
              </li>
              <li>
                <strong>Road and pavement use:</strong> powered add-ons and trikes are subject to
                UK rules on power, speed and where they can be used. Only list kit that is legal to
                use as described, and buyers should check what applies to them, including
                insurance.
              </li>
            </ul>
          </>
        ),
      },
          ]
        : []),
      {
        question: 'What happens if a prohibited item is listed?',
        answer: (
          <p>
            Relay can remove it at any time. If you spot one, use <strong>Report this listing</strong>{' '}
            on the listing page and say why.
          </p>
        ),
      },
    ],
  },
  {
    id: 'liability',
    title: 'Liability & safety',
    entries: [
      {
        question: "What is Relay's role?",
        answer: (
          <p>
            Relay is an introductory peer-to-peer marketplace and payment facilitator. Items are
            sold by their owners, not by Relay. We introduce buyers and sellers and, through
            Stripe, hold the buyer's payment until delivery is confirmed, then release it or
            refund it under the rules in the Terms.
          </p>
        ),
      },
      {
        question: 'Does Relay inspect or certify equipment?',
        answer: (
          <p>
            No. Relay doesn't see, test, inspect or certify any equipment, and a listing is the
            seller's own description. Before you use second-hand kit, especially anything that
            bears your weight or travels at speed, have it checked by the club, the manufacturer
            or a qualified mechanic.
          </p>
        ),
      },
      {
        question: 'Who is responsible if something fails, is damaged or someone is hurt?',
        answer: (
          <>
            <p>
              To the fullest extent the law allows, Relay accepts no liability for structural
              failure of equipment, damage in transit, or injury arising from equipment bought or
              sold through the marketplace.
            </p>
            <p className="mt-2">
              This doesn't limit anything the law doesn't allow us to limit, such as liability for
              fraud, or for death or personal injury caused by our own negligence, and it doesn't
              affect your legal rights as a buyer, including against a seller acting as a business.
              See section 13 of the{' '}
              <Link to="/terms" className="underline hover:text-[var(--color-ink)]">
                Terms
              </Link>
              .
            </p>
          </>
        ),
      },
    ],
  },
];

// The answers are JSX, so pull their visible text out for searching.
function nodeText(node: React.ReactNode): string {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(nodeText).join(' ');
  if (isValidElement<{ children?: React.ReactNode }>(node)) {
    return Children.toArray(node.props.children).map(nodeText).join(' ');
  }
  return '';
}

function FaqItem({ entry, forceOpen = false }: { entry: FaqEntry; forceOpen?: boolean }) {
  // null = follow the search (auto-open on a few hits); a click overrides it.
  const [override, setOverride] = useState<boolean | null>(null);
  const open = override ?? forceOpen;
  const panelId = useId();
  return (
    <div className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-paper-raised)]">
      <h3 className="text-base">
        <button
          type="button"
          onClick={() => setOverride(!open)}
          aria-expanded={open}
          aria-controls={panelId}
          className="flex w-full items-center justify-between gap-4 rounded-2xl p-5 text-left font-medium"
        >
          <span>{entry.question}</span>
          <ChevronDown
            size={18}
            aria-hidden="true"
            className={`shrink-0 text-[var(--color-ink-soft)] transition-transform ${open ? 'rotate-180' : ''}`}
          />
        </button>
      </h3>
      <div
        id={panelId}
        hidden={!open}
        className="px-5 pb-5 text-sm leading-relaxed text-[var(--color-ink-soft)]"
      >
        {entry.answer}
      </div>
    </div>
  );
}

export function Faq() {
  const { hash } = useLocation();
  const [query, setQuery] = useState('');
  const searching = query.trim().length > 0;

  const indexed = useMemo(
    () =>
      SECTIONS.map((section) => ({
        section,
        entries: section.entries.map((entry) => ({ entry, answerText: nodeText(entry.answer) })),
      })),
    [],
  );

  const visible = useMemo(
    () =>
      indexed
        .map(({ section, entries }) => ({
          section,
          entries: entries
            .filter(
              ({ entry, answerText }) =>
                !searching || matches(query, entry.question, section.title, answerText),
            )
            // Questions that match in the title itself come first.
            .sort(
              (a, b) =>
                (searching ? matchScore(query, b.entry.question) - matchScore(query, a.entry.question) : 0),
            )
            .map((e) => e.entry),
        }))
        .filter(({ entries }) => entries.length > 0),
    [indexed, query, searching],
  );
  const resultCount = visible.reduce((n, v) => n + v.entries.length, 0);

  const suggestions = useMemo(
    () =>
      searching
        ? rankSuggestions(
            query,
            SECTIONS.flatMap((s) => s.entries.map((e) => ({ label: e.question, hint: s.title }))),
            6,
          )
        : [],
    [query, searching],
  );

  // React Router doesn't scroll to #anchors on its own, and /faq/tax now
  // redirects to /faq#tax.
  useEffect(() => {
    if (!hash) return;
    document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash]);

  return (
    <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
      <p className="mb-3 text-sm font-medium uppercase tracking-[0.14em] text-[var(--color-brand)]">
        Help
      </p>
      <h1 className="text-4xl">Frequently asked questions</h1>
      <p className="mt-4 text-[15px] text-[var(--color-ink-soft)]">
        How buying, selling, payments and delivery work on Relay. For the formal wording see the{' '}
        <Link to="/terms" className="underline hover:text-[var(--color-ink)]">
          Terms
        </Link>{' '}
        and{' '}
        <Link to="/how-it-works" className="underline hover:text-[var(--color-ink)]">
          How it works
        </Link>
        .
      </p>

      <SearchBox
        value={query}
        onChange={setQuery}
        suggestions={suggestions}
        label="Search the FAQ"
        placeholder="Search, e.g. “refund”, “postage”, “fees”…"
        className="mt-6"
      />
      <p className="sr-only" role="status">
        {searching ? `${resultCount} question${resultCount === 1 ? '' : 's'} found` : ''}
      </p>

      <nav aria-label="FAQ sections" className="mt-6 flex flex-wrap gap-2">
        {SECTIONS.map((s) => (
          <a
            key={s.id}
            href={`#${s.id}`}
            className="rounded-full border border-[var(--color-line)] px-3.5 py-1.5 text-xs font-medium text-[var(--color-ink-soft)] hover:border-[var(--color-ink)] hover:text-[var(--color-ink)]"
          >
            {s.title}
          </a>
        ))}
      </nav>

      {searching && resultCount === 0 && (
        <p className="mt-10 text-sm text-[var(--color-ink-soft)]">
          No questions match “{query.trim()}”. Try a simpler word, or email us — the address is in
          the footer.
        </p>
      )}

      <div className="mt-10 space-y-10">
        {visible.map(({ section, entries }) => (
          <section key={section.id} id={section.id} aria-labelledby={`${section.id}-heading`} className="scroll-mt-6">
            <h2 id={`${section.id}-heading`} className="mb-3 text-xl">
              {section.title}
            </h2>
            {section.id === 'tax' && <LegalDraftNotice />}
            <div className="space-y-3">
              {entries.map((entry) => (
                <FaqItem key={entry.question} entry={entry} forceOpen={searching && resultCount <= 3} />
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
