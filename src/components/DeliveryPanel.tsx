import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import QRCode from 'qrcode';
import { CheckCircle2, FileText, Loader2, MapPin, Printer, QrCode, Truck, X } from 'lucide-react';
import {
  confirmReceipt,
  deleteDeliveryEvidence,
  generateHandoverCode,
  getDeliveryEvidenceUrl,
  requestShippingQuote,
  updateDeliveryDetails,
  uploadDeliveryEvidence,
  type MyOrder,
} from '@/lib/supabaseData';
import { formatDate, formatDateTime } from '@/lib/format';
import { refundWindowEnd } from '@/lib/refundWindow';
import type { TrackerStep } from './OrderStatusTracker';
import { ArrangeDeliveryCard } from './ArrangeDeliveryCard';

export const METHOD_LABEL: Record<string, string> = {
  collection: 'Local collection',
  courier: 'Courier / parcel',
  freight: 'Freight',
};

/**
 * The order's overall lifecycle, lead-tracker style — hoisted out of this
 * panel so TransactionDetails can show it once, above both this panel and
 * RefundPanel, instead of it living only inside the delivery section.
 */
export function getDeliveryTrackerSteps(order: MyOrder): TrackerStep[] {
  const isCollection = order.deliveryMethod === 'collection' || !order.deliveryMethod;
  const receivedAt = order.receivedConfirmedAt ?? undefined;
  const steps: TrackerStep[] = [
    { label: 'Paid', timestamp: order.createdAt },
    ...(isCollection
      ? []
      : [
          {
            label: 'Shipped',
            timestamp: order.shippedAt,
            state: order.trackingStatus === 'delivered' && !order.shippedAt ? ('done' as const) : undefined,
          },
        ]),
    {
      label: isCollection ? 'Handed over' : 'Delivered',
      timestamp: receivedAt ?? (order.trackingStatus === 'delivered' ? order.deliveredAt : undefined),
      state: order.trackingStatus === 'delivered' && !receivedAt ? 'current' : undefined,
    },
    order.status === 'refunded'
      ? { label: 'Refunded', state: 'error' }
      : { label: 'Paid out', state: order.transferStatus === 'released' ? 'done' : undefined },
  ];
  return steps;
}

function EvidenceThumb({ orderId, path, onRemoved }: { orderId: string; path: string; onRemoved: () => void }) {
  const [url, setUrl] = useState<string | null>(null);
  const isImage = !/\.pdf$/i.test(path);

  useEffect(() => {
    let cancelled = false;
    getDeliveryEvidenceUrl(path).then((u) => {
      if (!cancelled) setUrl(u);
    });
    return () => {
      cancelled = true;
    };
  }, [path]);

  return (
    <div className="relative">
      <a href={url ?? undefined} target="_blank" rel="noreferrer" className="block">
        {isImage ? (
          <div
            className="h-14 w-14 rounded-lg border border-[var(--color-line)] bg-cover bg-center"
            style={url ? { backgroundImage: `url(${url})` } : undefined}
          />
        ) : (
          <div className="flex h-14 w-14 items-center justify-center rounded-lg border border-[var(--color-line)] text-[var(--color-ink-soft)]">
            <FileText size={18} />
          </div>
        )}
      </a>
      <button
        onClick={async () => {
          await deleteDeliveryEvidence(orderId, path);
          onRemoved();
        }}
        aria-label="Remove evidence"
        className="absolute -right-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-[var(--color-ink)] text-white"
      >
        <X size={10} />
      </button>
    </div>
  );
}

/**
 * Relay doesn't book carriers — this is a shared place for the buyer and
 * seller to ask for a quote (which nudges the other side via a message),
 * record whatever they actually arranged externally, and attach real proof
 * (a photo of a receipt or tracking label) rather than just a typed reference.
 */
export function DeliveryPanel({ order, onChanged }: { order: MyOrder; onChanged: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [method, setMethod] = useState(order.deliveryMethod ?? '');
  const [trackingReference, setTrackingReference] = useState(order.trackingReference ?? '');
  const [trackingUrl, setTrackingUrl] = useState(order.trackingUrl ?? '');
  const [notes, setNotes] = useState(order.deliveryNotes ?? '');
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [handoverQr, setHandoverQr] = useState<{ dataUrl: string; expiresAt: string; scanUrl: string } | null>(null);
  const [linkCopied, setLinkCopied] = useState(false);
  const navigate = useNavigate();
  const [codeEntry, setCodeEntry] = useState('');
  const [codeError, setCodeError] = useState<string | null>(null);

  async function handleRequestQuote() {
    setError(null);
    setBusy(true);
    try {
      await requestShippingQuote(order.id);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not request a quote.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSave() {
    setError(null);
    setBusy(true);
    try {
      await updateDeliveryDetails(order.id, {
        method: (method as 'collection' | 'courier' | 'freight') || undefined,
        trackingReference,
        trackingUrl,
        notes,
      });
      setEditing(false);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save those details.');
    } finally {
      setBusy(false);
    }
  }

  async function handleMarkShipped() {
    setError(null);
    setBusy(true);
    try {
      await updateDeliveryDetails(order.id, { markShipped: true });
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not mark this as shipped.');
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmReceipt() {
    setError(null);
    setBusy(true);
    try {
      await confirmReceipt(order.id);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not confirm receipt.');
    } finally {
      setBusy(false);
    }
  }

  async function handleMarkDelivered() {
    setError(null);
    setBusy(true);
    try {
      await updateDeliveryDetails(order.id, { markDelivered: true });
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not mark this as delivered.');
    } finally {
      setBusy(false);
    }
  }

  async function handleGenerateHandoverCode() {
    setError(null);
    setBusy(true);
    try {
      const { token, expiresAt } = await generateHandoverCode(order.id);
      const scanUrl = `${window.location.origin}/scan/${token}`;
      const dataUrl = await QRCode.toDataURL(scanUrl, { width: 220, margin: 1 });
      setHandoverQr({ dataUrl, expiresAt, scanUrl });
      setLinkCopied(false);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate a handover code.');
    } finally {
      setBusy(false);
    }
  }

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      await uploadDeliveryEvidence(order.id, file);
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not upload that file.');
    } finally {
      setUploading(false);
    }
  }

  // Only worth telling the buyer while there's still time to act on it.
  const windowEnd = refundWindowEnd(order);
  const refundOpenUntil =
    order.role === 'buyer' && order.status === 'paid' && !order.refundRequestId && windowEnd && windowEnd.getTime() > Date.now()
      ? windowEnd
      : null;
  const hasArranged = Boolean(order.deliveryMethod || order.trackingReference || order.trackingUrl);
  // Details are what got agreed *before* dispatch. The one thing still worth
  // filling in afterwards is the tracking reference — "Mark as delivered"
  // is blocked without one — so a seller who shipped without it keeps the
  // button until they've added it.
  const canEditDetails =
    !order.shippedAt ||
    (order.role === 'seller' &&
      (order.deliveryMethod === 'courier' || order.deliveryMethod === 'freight') &&
      !order.trackingReference &&
      order.trackingStatus !== 'delivered');
  const isCollection = order.deliveryMethod === 'collection' || !order.deliveryMethod;
  const needsDelivery =
    order.status === 'paid' && order.transferStatus === 'pending' && !order.shippedAt && order.deliveryMethod !== 'collection';

  // Camera not working? The buyer can paste the link or code the seller or driver sends.
  function handleCodeEntry(e: React.FormEvent) {
    e.preventDefault();
    const token = codeEntry.match(/[a-f0-9]{64}/i)?.[0];
    if (!token) {
      setCodeError("That doesn't look like a handover code or link.");
      return;
    }
    navigate(`/scan/${token.toLowerCase()}`);
  }
  // Scopes the print CSS below to this order's own label — this panel can
  // render more than once on one page (e.g. a seller's order list).
  const labelPrintId = `shipping-label-${order.id}`;

  return (
    <div className="col-span-full border-t border-[var(--color-line)] pt-3">
      <p className="mb-1.5 flex items-center gap-1.5 font-medium text-[var(--color-ink)]">
        <Truck size={13} /> Delivery
      </p>

      {order.shippingAddress && (
        <div className="mb-3 flex items-start gap-2 rounded-lg bg-[var(--color-paper)] p-2.5">
          <MapPin size={14} className="mt-0.5 shrink-0 text-[var(--color-ink-soft)]" />
          <div className="text-[var(--color-ink-soft)]">
            {order.shippingRecipientName && (
              <p className="font-medium text-[var(--color-ink)]">{order.shippingRecipientName}</p>
            )}
            <p>{order.shippingAddress.line1}</p>
            {order.shippingAddress.line2 && <p>{order.shippingAddress.line2}</p>}
            <p>
              {[order.shippingAddress.city, order.shippingAddress.state, order.shippingAddress.postal_code]
                .filter(Boolean)
                .join(', ')}
            </p>
            <p>{order.shippingAddress.country}</p>
          </div>
        </div>
      )}

      {error && <p role="alert" className="mb-2 text-[var(--color-brand-dark)]">{error}</p>}

      {needsDelivery && <ArrangeDeliveryCard order={order} />}

      {!editing && (
        <>
          {hasArranged ? (
            <p>
              {order.deliveryMethod ? METHOD_LABEL[order.deliveryMethod] : 'Method not yet set'}
              {order.trackingReference && ` · ${order.trackingReference}`}
              {order.trackingUrl && (
                <>
                  {' · '}
                  <a
                    href={order.trackingUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[var(--color-brand-dark)] hover:underline"
                  >
                    Track
                  </a>
                </>
              )}
            </p>
          ) : order.quoteRequestedAt ? (
            <p>Quote requested {formatDateTime(order.quoteRequestedAt)}</p>
          ) : (
            <p>Not yet arranged.</p>
          )}
          {order.deliveryNotes && <p className="mt-1 text-[var(--color-ink-soft)]">{order.deliveryNotes}</p>}

          {/* Always mounted so screen readers announce the message when it
              appears — the Confirm receipt button disappears once it's
              confirmed, so this is what shows the action took effect. */}
          <div aria-live="polite">
            {order.receivedConfirmedAt && (
              <p className="mt-2 flex items-start gap-1.5 rounded-lg bg-[var(--color-moss-soft)] px-2.5 py-2 text-xs font-medium text-[var(--color-ink)]">
                <CheckCircle2 size={14} aria-hidden="true" className="mt-px shrink-0 text-[var(--color-moss-dark)]" />
                <span>
                  {order.role === 'buyer'
                    ? `Receipt confirmed ${formatDateTime(order.receivedConfirmedAt)}`
                    : `The buyer confirmed receipt ${formatDateTime(order.receivedConfirmedAt)}`}
                  {order.transferStatus === 'released'
                    ? order.role === 'buyer'
                      ? ' — your payment has been released to the seller.'
                      : ' — your payment has been released to your account.'
                    : '.'}
                  {refundOpenUntil && (
                    <span className="mt-0.5 block font-normal text-[var(--color-ink-soft)]">
                      Something wrong? You can still request a refund until {formatDate(refundOpenUntil)}.
                    </span>
                  )}
                </span>
              </p>
            )}
          </div>

          {order.transferStatus === 'pending' && (
            <p className="mt-2 text-[10px] text-[var(--color-ink-soft)]">
              {order.trackingStatus === 'delivered' && !order.receivedConfirmedAt
                ? 'Paying out automatically in 48 hours unless receipt is confirmed or an issue is raised sooner.'
                : "Held until the order's confirmed received, or automatically after 14 days."}
            </p>
          )}

          <div className="mt-2 flex flex-wrap gap-3">
            {!order.quoteRequestedAt && !hasArranged && (
              <button
                onClick={handleRequestQuote}
                disabled={busy}
                className="flex items-center gap-1.5 rounded-full bg-[var(--color-ink)] px-3 py-1.5 text-xs font-medium text-white hover:bg-black disabled:opacity-60"
              >
                {busy && <Loader2 size={12} className="animate-spin" />}
                Request a shipping quote
              </button>
            )}
            {order.role === 'seller' && !isCollection && !order.shippedAt && order.transferStatus === 'pending' && (
              <button
                onClick={handleMarkShipped}
                disabled={busy}
                className="flex items-center gap-1.5 rounded-full bg-[var(--color-ink)] px-3 py-1.5 text-xs font-medium text-white hover:bg-black disabled:opacity-60"
              >
                {busy && <Loader2 size={12} className="animate-spin" />}
                Mark as shipped
              </button>
            )}
            {order.role === 'seller' &&
              order.shippedAt &&
              (order.deliveryMethod === 'courier' || order.deliveryMethod === 'freight') &&
              order.trackingStatus !== 'delivered' &&
              order.transferStatus === 'pending' && (
                <button
                  onClick={handleMarkDelivered}
                  disabled={busy || !order.trackingReference}
                  title={!order.trackingReference ? 'Add a tracking reference first' : undefined}
                  className="flex items-center gap-1.5 rounded-full bg-[var(--color-ink)] px-3 py-1.5 text-xs font-medium text-white hover:bg-black disabled:opacity-60"
                >
                  {busy && <Loader2 size={12} className="animate-spin" />}
                  Mark as delivered
                </button>
              )}
            {order.role === 'buyer' && order.transferStatus === 'pending' && !order.receivedConfirmedAt && (
              <button
                onClick={handleConfirmReceipt}
                disabled={busy}
                className="flex items-center gap-1.5 rounded-full bg-[var(--color-moss-dark)] px-3 py-1.5 text-xs font-medium text-white hover:opacity-90 disabled:opacity-60"
              >
                {busy && <Loader2 size={12} className="animate-spin" />}
                Confirm receipt
              </button>
            )}
            {order.role === 'seller' && order.transferStatus === 'pending' && (isCollection || !order.shippedAt) && (
              <button
                onClick={handleGenerateHandoverCode}
                disabled={busy}
                className="flex items-center gap-1.5 rounded-full border border-[var(--color-line)] px-3 py-1.5 text-xs font-medium text-[var(--color-ink-soft)] hover:border-[var(--color-ink)] hover:text-[var(--color-ink)] disabled:opacity-60"
              >
                {busy ? <Loader2 size={12} className="animate-spin" /> : <QrCode size={12} />}
                {handoverQr
                  ? 'Regenerate handover code'
                  : isCollection
                    ? 'Generate handover QR code'
                    : 'Generate QR to print on parcel'}
              </button>
            )}
            {canEditDetails && (
              <button
                onClick={() => setEditing(true)}
                className="rounded-full border border-[var(--color-line)] px-3 py-1.5 text-xs font-medium text-[var(--color-ink-soft)] hover:border-[var(--color-ink)] hover:text-[var(--color-ink)]"
              >
                {hasArranged || order.deliveryNotes ? 'Edit details' : 'Record what was arranged'}
              </button>
            )}
          </div>

          {order.role === 'buyer' && order.transferStatus === 'pending' && !order.receivedConfirmedAt && (
            <form onSubmit={handleCodeEntry} className="mt-3">
              <label htmlFor={`code-${order.id}`} className="block text-[10px] text-[var(--color-ink-soft)]">
                Can't scan? Paste the handover link or code the seller sent you.
              </label>
              <div className="mt-1 flex gap-2">
                <input
                  id={`code-${order.id}`}
                  value={codeEntry}
                  onChange={(e) => {
                    setCodeEntry(e.target.value);
                    setCodeError(null);
                  }}
                  placeholder="Handover link or code"
                  autoComplete="off"
                  className="min-w-0 flex-1 rounded-lg border border-[var(--color-line)] bg-[var(--color-paper)] px-2.5 py-1.5 text-xs outline-none focus:border-[var(--color-ink-soft)]"
                />
                <button
                  type="submit"
                  disabled={!codeEntry.trim()}
                  className="rounded-full border border-[var(--color-line)] px-3 py-1.5 text-xs font-medium text-[var(--color-ink-soft)] hover:border-[var(--color-ink)] hover:text-[var(--color-ink)] disabled:opacity-60"
                >
                  Open
                </button>
              </div>
              {codeError && <p role="alert" className="mt-1 text-[var(--color-brand-dark)]">{codeError}</p>}
            </form>
          )}

          {handoverQr && (
            <div className="mt-3 rounded-xl border border-[var(--color-line)] p-3">
              <style>{`
                @media print {
                  body * { visibility: hidden; }
                  #${labelPrintId}, #${labelPrintId} * { visibility: visible; }
                  #${labelPrintId} { position: fixed; inset: 0; padding: 32px; }
                }
              `}</style>
              <div id={labelPrintId} className="mx-auto max-w-xs text-center">
                {!isCollection && (
                  <div className="mb-3 text-left">
                    <p className="text-[10px] font-medium uppercase tracking-wide text-[var(--color-ink-soft)]">
                      Ship to
                    </p>
                    {order.shippingAddress ? (
                      <div className="mt-1 text-sm leading-relaxed">
                        <p className="font-medium text-[var(--color-ink)]">
                          {order.shippingRecipientName ?? order.counterpartyName}
                        </p>
                        <p>{order.shippingAddress.line1}</p>
                        {order.shippingAddress.line2 && <p>{order.shippingAddress.line2}</p>}
                        <p>
                          {[order.shippingAddress.city, order.shippingAddress.state, order.shippingAddress.postal_code]
                            .filter(Boolean)
                            .join(', ')}
                        </p>
                        <p>{order.shippingAddress.country}</p>
                      </div>
                    ) : (
                      <p className="mt-1 text-sm text-[var(--color-ink-soft)]">
                        Address not available yet — refresh in a moment.
                      </p>
                    )}
                  </div>
                )}
                <img src={handoverQr.dataUrl} alt="Handover QR code" className="mx-auto h-40 w-40" />
                <p className="mt-2 text-xs text-[var(--color-ink-soft)]">
                  {order.title} · Order {order.id.slice(0, 8)}
                </p>
              </div>

              <div className="mt-3 flex flex-wrap justify-center gap-2">
                {!isCollection && (
                  <button
                    onClick={() => window.print()}
                    className="flex items-center gap-1.5 rounded-full border border-[var(--color-line)] px-3 py-1.5 text-xs font-medium text-[var(--color-ink-soft)] hover:border-[var(--color-ink)] hover:text-[var(--color-ink)]"
                  >
                    <Printer size={12} /> Print label
                  </button>
                )}
                <a
                  href={handoverQr.scanUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1.5 rounded-full border border-[var(--color-line)] px-3 py-1.5 text-xs font-medium text-[var(--color-ink-soft)] hover:border-[var(--color-ink)] hover:text-[var(--color-ink)]"
                >
                  Open link
                </a>
                <button
                  onClick={() => {
                    navigator.clipboard
                      ?.writeText(handoverQr.scanUrl)
                      .then(() => setLinkCopied(true))
                      .catch(() => setLinkCopied(false));
                  }}
                  className="flex items-center gap-1.5 rounded-full border border-[var(--color-line)] px-3 py-1.5 text-xs font-medium text-[var(--color-ink-soft)] hover:border-[var(--color-ink)] hover:text-[var(--color-ink)]"
                >
                  {linkCopied ? 'Copied' : 'Copy link'}
                </button>
              </div>

              <p className="mt-2 text-center text-[var(--color-ink-soft)]">
                {isCollection
                  ? 'Show this to the buyer at handover.'
                  : 'Print this and stick it on the parcel. Scan it yourself when you send it to mark the order shipped, then the buyer scans it again when it arrives.'}{' '}
                {!isCollection && 'Using a driver instead? Send them a screenshot and ask them to show it to the buyer on delivery. If the buyer can\'t scan it, they can still confirm receipt themselves.'}{' '}
                Expires {formatDateTime(handoverQr.expiresAt)}.
              </p>
            </div>
          )}

        </>
      )}

      {editing && (
        <div className="mt-1 space-y-2">
          <select
            value={method}
            onChange={(e) => setMethod(e.target.value)}
            className="w-full rounded-lg border border-[var(--color-line)] bg-[var(--color-paper)] px-2.5 py-1.5 text-xs outline-none focus:border-[var(--color-ink-soft)]"
          >
            <option value="">Method…</option>
            <option value="collection">Local collection</option>
            <option value="courier">Courier / parcel</option>
            <option value="freight">Freight</option>
          </select>
          <input
            value={trackingReference}
            onChange={(e) => setTrackingReference(e.target.value)}
            placeholder="Tracking reference (optional)"
            className="w-full rounded-lg border border-[var(--color-line)] bg-[var(--color-paper)] px-2.5 py-1.5 text-xs outline-none focus:border-[var(--color-ink-soft)]"
          />
          <input
            value={trackingUrl}
            onChange={(e) => setTrackingUrl(e.target.value)}
            placeholder="Tracking link (optional)"
            className="w-full rounded-lg border border-[var(--color-line)] bg-[var(--color-paper)] px-2.5 py-1.5 text-xs outline-none focus:border-[var(--color-ink-soft)]"
          />
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Meeting point / notes — e.g. where and when to collect, or anything else worth flagging"
            rows={2}
            className="w-full resize-none rounded-lg border border-[var(--color-line)] bg-[var(--color-paper)] px-2.5 py-1.5 text-xs outline-none focus:border-[var(--color-ink-soft)]"
          />
          <div className="flex gap-2">
            <button
              onClick={handleSave}
              disabled={busy}
              className="flex items-center gap-1.5 rounded-full bg-[var(--color-ink)] px-3 py-1.5 text-xs font-medium text-white hover:bg-black disabled:opacity-60"
            >
              {busy && <Loader2 size={12} className="animate-spin" />}
              Save
            </button>
            <button
              onClick={() => setEditing(false)}
              className="text-xs text-[var(--color-ink-soft)] hover:text-[var(--color-ink)]"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      <div className="mt-3 border-t border-[var(--color-line)] pt-3">
        <p className="mb-1.5 font-medium text-[var(--color-ink)]">
          Evidence{order.evidencePaths.length > 0 && ` (${order.evidencePaths.length})`}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {order.evidencePaths.map((path) => (
            <EvidenceThumb key={path} orderId={order.id} path={path} onRemoved={onChanged} />
          ))}
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="flex h-14 w-14 items-center justify-center rounded-lg border border-dashed border-[var(--color-line)] text-[var(--color-ink-soft)] hover:border-[var(--color-ink)] hover:text-[var(--color-ink)] disabled:opacity-60"
          >
            {uploading ? <Loader2 size={14} className="animate-spin" /> : '+'}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,.pdf"
            onChange={handleUpload}
            className="hidden"
          />
        </div>
        <p className="mt-1.5 text-[var(--color-ink-soft)]">
          Upload a photo of a receipt, drop-off slip, or tracking label as proof.
        </p>
      </div>
    </div>
  );
}
