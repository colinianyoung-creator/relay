import { buyerServiceFee } from '@/lib/fees';
import { CONDITIONS, SPORTS, STORAGE_CONDITIONS, type Currency, type Listing } from '@/types';

/**
 * Pro-forma quote for grant funders and club treasurers. jsPDF and qrcode are
 * imported on demand so they stay out of the main bundle until someone clicks
 * the button.
 */

export interface QuoteLine {
  title: string;
  sellerName: string;
  sportLabel: string | null;
  conditionLabel: string | null;
  /** Every spec worth putting in front of a funder: fit numbers, facts, free-text measurements. */
  specs: { label: string; value: string }[];
  /** Null when the line is part of an agreed lot total (see Quote.subtotal). */
  price: number | null;
}

export interface Quote {
  /** Short reference printed on the quote, e.g. RLY-1A2B3C4D. */
  reference: string;
  lines: QuoteLine[];
  currency: Currency;
  /** Agreed total for the lines, when it isn't just their prices summed (a lot or negotiated invoice). */
  subtotal?: number;
  /** Buyer service fee actually charged at checkout. */
  serviceFee: number;
  /** Where the funder pays. Printed as a link and encoded in the QR code. */
  checkoutUrl: string;
  /** Set for a seller-issued invoice, which only that buyer can pay. */
  invoiceFor?: string;
  /** Added to the heading, e.g. a club gear lot name. */
  lotTitle?: string;
}

const STRUCTURED: { key: keyof Listing; label: string; unit: string }[] = [
  { key: 'seatWidthCm', label: 'Seat width', unit: 'cm' },
  { key: 'seatDepthCm', label: 'Seat depth', unit: 'cm' },
  { key: 'weightCapacityKg', label: 'Weight capacity', unit: 'kg' },
  { key: 'minUserHeightCm', label: 'Min. user height', unit: 'cm' },
  { key: 'maxUserHeightCm', label: 'Max. user height', unit: 'cm' },
  { key: 'minUserWeightKg', label: 'Min. user weight', unit: 'kg' },
  { key: 'maxUserWeightKg', label: 'Max. user weight', unit: 'kg' },
];

export function listingToQuoteLine(listing: Listing): QuoteLine {
  const specs: { label: string; value: string }[] = [];
  for (const { key, label, unit } of STRUCTURED) {
    const v = listing[key];
    if (typeof v === 'number') specs.push({ label, value: `${v} ${unit}` });
  }
  if (listing.boughtNewOn) {
    specs.push({
      label: 'Bought new',
      value: new Date(`${listing.boughtNewOn}T00:00:00`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }),
    });
  }
  const stored = STORAGE_CONDITIONS.find((c) => c.id === listing.storageCondition)?.label;
  if (stored) specs.push({ label: 'Stored', value: stored });
  // Free-text measurements (camber, wheel size...) — skip any that repeat a structured row.
  const have = new Set(specs.map((s) => s.label.toLowerCase()));
  for (const m of listing.measurements) {
    if (!have.has(m.label.toLowerCase())) specs.push(m);
  }
  return {
    title: listing.title,
    sellerName: listing.seller.name,
    sportLabel: SPORTS.find((s) => s.id === listing.sport)?.label ?? null,
    conditionLabel: CONDITIONS.find((c) => c.id === listing.condition)?.label ?? null,
    specs,
    price: listing.price ?? 0,
  };
}

export function quoteForListing(listing: Listing, origin: string): Quote {
  const price = listing.price ?? 0;
  return {
    reference: `RLY-${listing.id.slice(0, 8).toUpperCase()}`,
    lines: [listingToQuoteLine(listing)],
    currency: listing.currency,
    serviceFee: buyerServiceFee(price),
    checkoutUrl: `${origin}/checkout/listing/${listing.id}`,
  };
}

// --- drawing ---------------------------------------------------------------

const INK: [number, number, number] = [31, 28, 24];
const SOFT: [number, number, number] = [108, 102, 94];
const LINE: [number, number, number] = [222, 216, 205];
const BRAND: [number, number, number] = [255, 77, 46];
const PAPER_TINT: [number, number, number] = [250, 247, 241];

const MARGIN = 18;
const PAGE_W = 210;
const PAGE_H = 297;
const CONTENT_W = PAGE_W - MARGIN * 2;

function money(amount: number, currency: Currency): string {
  return new Intl.NumberFormat('en-GB', { style: 'currency', currency }).format(amount);
}

export async function buildQuotePdf(quote: Quote) {
  const [{ jsPDF }, QRCode] = await Promise.all([import('jspdf'), import('qrcode')]);
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  const issued = new Date();
  const subtotal = quote.subtotal ?? quote.lines.reduce((sum, l) => sum + (l.price ?? 0), 0);
  const total = subtotal + quote.serviceFee;
  const qr = await QRCode.toDataURL(quote.checkoutUrl, { margin: 1, width: 360, errorCorrectionLevel: 'M' });

  let y = MARGIN;
  const ensure = (needed: number) => {
    if (y + needed > PAGE_H - 28) {
      doc.addPage();
      y = MARGIN;
    }
  };
  const text = (s: string, x: number, size: number, color = INK, style: 'normal' | 'bold' = 'normal') => {
    doc.setFont('helvetica', style).setFontSize(size).setTextColor(...color);
    doc.text(s, x, y);
  };

  // Header: wordmark + document title
  doc.setFillColor(...BRAND).circle(MARGIN + 3, y + 1.2, 3, 'F');
  text('Relay Adaptive', MARGIN + 9, 15, INK, 'bold');
  doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(...SOFT);
  doc.text('Adaptive sports and active equipment', MARGIN + 9, y + 5.5);
  doc.setFont('helvetica', 'bold').setFontSize(18).setTextColor(...INK);
  doc.text('PRO-FORMA INVOICE', PAGE_W - MARGIN, y + 1, { align: 'right' });
  doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(...SOFT);
  doc.text('Quote for grant funders and club treasurers', PAGE_W - MARGIN, y + 5.5, { align: 'right' });
  y += 14;
  doc.setDrawColor(...LINE).line(MARGIN, y, PAGE_W - MARGIN, y);
  y += 8;

  // Meta row
  const meta: [string, string][] = [
    ['Quote reference', quote.reference],
    ['Date issued', issued.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })],
    ['Currency', quote.currency],
  ];
  if (quote.invoiceFor) meta.push(['Issued to', quote.invoiceFor]);
  const colW = CONTENT_W / meta.length;
  meta.forEach(([label, value], i) => {
    const x = MARGIN + i * colW;
    doc.setFont('helvetica', 'normal').setFontSize(7.5).setTextColor(...SOFT);
    doc.text(label.toUpperCase(), x, y);
    doc.setFont('helvetica', 'bold').setFontSize(10).setTextColor(...INK);
    doc.text(doc.splitTextToSize(value, colW - 4), x, y + 5);
  });
  y += 16;

  if (quote.lotTitle) {
    text(quote.lotTitle, MARGIN, 11, INK, 'bold');
    y += 7;
  }

  // Items
  quote.lines.forEach((line) => {
    doc.setFont('helvetica', 'bold').setFontSize(13);
    const titleLines = doc.splitTextToSize(line.title, CONTENT_W - 36) as string[];
    const specRows = Math.ceil(line.specs.length / 2);
    ensure(titleLines.length * 6 + 14 + specRows * 9 + 6);

    doc.setFont('helvetica', 'bold').setFontSize(13).setTextColor(...INK);
    doc.text(titleLines, MARGIN, y);
    doc.setFont('helvetica', 'bold').setFontSize(13);
    doc.text(line.price === null ? 'Included' : money(line.price, quote.currency), PAGE_W - MARGIN, y, { align: 'right' });
    y += titleLines.length * 5.8;

    const sub = [line.sportLabel, line.conditionLabel && `Condition: ${line.conditionLabel}`, `Seller: ${line.sellerName}`]
      .filter(Boolean)
      .join('   |   ');
    doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(...SOFT);
    doc.text(sub, MARGIN, y);
    y += 6;

    if (line.specs.length > 0) {
      doc.setFont('helvetica', 'bold').setFontSize(7.5).setTextColor(...SOFT);
      doc.text('SPECIFICATIONS', MARGIN, y);
      y += 4;
      const half = CONTENT_W / 2;
      for (let i = 0; i < line.specs.length; i += 2) {
        ensure(10);
        [line.specs[i], line.specs[i + 1]].forEach((spec, col) => {
          if (!spec) return;
          const x = MARGIN + col * half;
          doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(...SOFT);
          doc.text(spec.label, x, y);
          doc.setFont('helvetica', 'bold').setFontSize(10).setTextColor(...INK);
          doc.text(doc.splitTextToSize(spec.value, half - 6)[0] as string, x, y + 4.6);
        });
        y += 9.5;
      }
    }
    y += 2;
    doc.setDrawColor(...LINE).line(MARGIN, y, PAGE_W - MARGIN, y);
    y += 7;
  });

  // Totals
  ensure(70);
  const totalsX = PAGE_W - MARGIN;
  const row = (label: string, value: string, bold = false, size = 10) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal').setFontSize(size).setTextColor(...INK);
    doc.text(label, totalsX - 70, y);
    doc.text(value, totalsX, y, { align: 'right' });
    y += bold ? 8 : 6;
  };
  row('Equipment price', money(subtotal, quote.currency));
  row('Buyer service fee', money(quote.serviceFee, quote.currency));
  doc.setDrawColor(...INK).line(totalsX - 70, y - 3, totalsX, y - 3);
  y += 2;
  row('Total to pay', money(total, quote.currency), true, 13);
  y += 4;

  // Payment block: QR + link + hold notice
  ensure(62);
  doc.setFillColor(...PAPER_TINT).setDrawColor(...LINE).roundedRect(MARGIN, y, CONTENT_W, 52, 3, 3, 'FD');
  doc.addImage(qr, 'PNG', MARGIN + 5, y + 5, 42, 42);
  const bx = MARGIN + 54;
  doc.setFont('helvetica', 'bold').setFontSize(11).setTextColor(...INK);
  doc.text('Pay securely on Relay', bx, y + 11);
  doc.setFont('helvetica', 'normal').setFontSize(8.5).setTextColor(...SOFT);
  doc.text(doc.splitTextToSize('Scan the code or follow the link. You will be asked to sign in or create a free account before paying by card.', CONTENT_W - 60), bx, y + 17);
  doc.setFont('helvetica', 'normal').setFontSize(8.5).setTextColor(...BRAND);
  doc.textWithLink(quote.checkoutUrl, bx, y + 29, { url: quote.checkoutUrl, maxWidth: CONTENT_W - 60 });
  doc.setFont('helvetica', 'normal').setFontSize(8.5).setTextColor(...SOFT);
  const notice =
    quote.invoiceFor
      ? `This invoice can only be paid by ${quote.invoiceFor}, signed in to their own Relay account.`
      : 'Anyone with a Relay account can pay this link, so a funder can pay on the buyer\'s behalf.';
  doc.text(doc.splitTextToSize(notice, CONTENT_W - 60), bx, y + 38);
  y += 60;

  ensure(40);
  doc.setFont('helvetica', 'bold').setFontSize(10).setTextColor(...INK);
  doc.text('How your payment is protected', MARGIN, y);
  y += 5.5;
  doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(...SOFT);
  const protect =
    "Payment is taken by Stripe and held in Relay's own Stripe account, not paid straight to the seller. It is passed to the seller once the buyer confirms the item has arrived, or up to 14 days after the seller marks it shipped if the buyer does not respond. The buyer can request a refund through Relay while the payment is still held. This is a payment hold run by Relay, not a separate escrow account or a regulated deposit scheme.";
  doc.setFont('helvetica', 'normal').setFontSize(9);
  const protectLines = doc.splitTextToSize(protect, CONTENT_W) as string[];
  doc.text(protectLines, MARGIN, y);
  y += protectLines.length * 4.2 + 5;

  const legal =
    'This is a pro-forma quotation, not a VAT invoice or a receipt. A payment receipt is issued by Stripe when you pay. The price is for this item only and holds while it remains listed and unsold on Relay.';
  doc.setFont('helvetica', 'normal').setFontSize(8);
  const legalLines = doc.splitTextToSize(legal, CONTENT_W) as string[];
  ensure(legalLines.length * 4 + 4);
  doc.setFontSize(8).setTextColor(...SOFT);
  doc.text(legalLines, MARGIN, y);

  // Footer on every page
  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    doc.setDrawColor(...LINE).line(MARGIN, PAGE_H - 16, PAGE_W - MARGIN, PAGE_H - 16);
    doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(...SOFT);
    doc.text(`Relay Adaptive  |  relayadaptive.com  |  ${quote.reference}`, MARGIN, PAGE_H - 10);
    doc.text(`Page ${p} of ${pages}`, PAGE_W - MARGIN, PAGE_H - 10, { align: 'right' });
  }

  return doc;
}

export async function generateQuotePdf(quote: Quote): Promise<void> {
  const doc = await buildQuotePdf(quote);
  doc.save(`Relay-quote-${quote.reference}.pdf`);
}
