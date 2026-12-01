import { useEffect, useRef, useState } from 'react';
import {
  BadgeCheck,
  PackagePlus,
  Loader2,
  Camera,
  Boxes,
  CreditCard,
  X,
  Tag,
  Check,
  ChevronDown,
  Truck,
  Archive,
  ArchiveRestore,
} from 'lucide-react';
import { useAuth } from '@/lib/auth';
import {
  fetchListingsBySeller,
  fetchSavedListings,
  fetchMessageThreads,
  fetchMyOrders,
  cancelCustomOrder,
  fetchOrderListings,
  fetchMyOffers,
  acceptOffer,
  declineOffer,
  counterOffer,
  withdrawOffer,
  uploadAvatar,
  fetchArchivedListingIds,
  archiveListing,
  unarchiveListing,
  deleteListing,
  fetchArchivedOrderIds,
  fetchArchivedOfferIds,
  archiveOffer,
  unarchiveOffer,
  archiveOrder,
  unarchiveOrder,
  type MessageThread,
  type MyOrder,
  type Offer,
} from '@/lib/supabaseData';
import { ListingCard } from '@/components/ListingCard';
import { ListingActionsMenu } from '@/components/ListingActionsMenu';
import { ListingRefRow } from '@/components/ListingRefRow';
import { DeliveryPanel, METHOD_LABEL, getDeliveryTrackerSteps } from '@/components/DeliveryPanel';
import type { TrackerStep } from '@/components/OrderStatusTracker';
import { ReviewForm } from '@/components/ReviewForm';
import { RefundPanel } from '@/components/RefundPanel';
import { TransactionDetails } from '@/components/TransactionDetails';
import { SavedSearches } from '@/components/SavedSearches';
import { SavedFitAlerts } from '@/components/SavedFitAlerts';
import { QuoteButton } from '@/components/QuoteButton';
import { listingToQuoteLine, type Quote } from '@/lib/proFormaPdf';
import { buyerServiceFee } from '@/lib/fees';
import { FitProfileForm } from '@/components/FitProfileForm';
import { PayoutsPanel } from '@/components/PayoutsPanel';
import { MessagesInbox } from '@/components/MessagesInbox';
import { ActionRequiredPanel } from '@/components/ActionRequiredPanel';
import { useActionItems } from '@/lib/actionItemsContext';
import { actionCountsByTab, type ActionItem, type ActionTab } from '@/lib/actionItems';
import { Avatar } from '@/components/Avatar';
import { Badge } from '@/components/Badge';
import { formatPrice, formatDateTime, timeAgo } from '@/lib/format';
import type { Listing } from '@/types';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';

const TABS = ['My listings', 'Saved', 'Messages', 'Offers', 'Orders', 'Payouts', 'Fit profile'] as const;

// A buyer and a seller side both live under Offers and Orders — this toggle
// (shared across both tabs, rather than one each) lets someone flip between
// "what am I buying" and "what am I selling" without losing their place.
function RoleToggle({
  value,
  onChange,
}: {
  value: 'buyer' | 'seller';
  onChange: (v: 'buyer' | 'seller') => void;
}) {
  return (
    <div className="mb-5 inline-flex rounded-full border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-1">
      {(['buyer', 'seller'] as const).map((r) => (
        <button
          key={r}
          onClick={() => onChange(r)}
          className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
            value === r
              ? 'bg-[var(--color-ink)] text-white'
              : 'text-[var(--color-ink-soft)] hover:text-[var(--color-ink)]'
          }`}
        >
          {r === 'buyer' ? 'Buying' : 'Selling'}
        </button>
      ))}
    </div>
  );
}

// Expanded, in-place detail for one order/offer row — clicking the listing
// reference reveals this instead of leaving the tab for the listing page,
// which may no longer even exist once an item has sold.
// A completed order — however it was paid for (Buy now, an accepted offer,
// or a seller-sent invoice) — should always be reviewable. This is the one
// place that covers all three, rather than only the direct-purchase
// checkout-confirmation redirect (see PurchaseCheckoutConfirm.tsx), which
// never fires for the other two and left them permanently unreviewable.
function OrderReviewSection({
  order,
  reviewerId,
  onSubmitted,
}: {
  order: MyOrder;
  reviewerId: string;
  onSubmitted: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  if (!order.listingId) return null;
  if (order.alreadyReviewed || submitted) {
    return <p className="col-span-full border-t border-[var(--color-line)] pt-3 text-[var(--color-moss-dark)]">Reviewed — thanks!</p>;
  }

  return (
    <div className="col-span-full border-t border-[var(--color-line)] pt-3">
      {open ? (
        <ReviewForm
          orderId={order.id}
          listingId={order.listingId}
          reviewerId={reviewerId}
          sellerId={order.counterpartyId}
          sellerName={order.counterpartyName}
          compact
          onSubmitted={() => {
            setSubmitted(true);
            onSubmitted();
          }}
        />
      ) : (
        <button
          onClick={() => setOpen(true)}
          className="rounded-full border border-[var(--color-line)] px-3 py-1.5 font-medium text-[var(--color-ink-soft)] hover:border-[var(--color-ink)] hover:text-[var(--color-ink)]"
        >
          Leave a review
        </button>
      )}
    </div>
  );
}

export function Account() {
  const { user, profile, loading: authLoading, refreshProfile } = useAuth();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [tab, setTab] = useState<(typeof TABS)[number]>(() => {
    const t = searchParams.get('tab');
    if (t === 'payouts') return 'Payouts';
    if (t === 'orders' || t === 'invoices') return 'Orders';
    if (t === 'offers') return 'Offers';
    return 'My listings';
  });
  const [viewRole, setViewRole] = useState<'buyer' | 'seller'>('buyer');
  const [myListings, setMyListings] = useState<Listing[] | null>(null);
  const [saved, setSaved] = useState<Listing[] | null>(null);
  const [messages, setMessages] = useState<MessageThread[] | null>(null);
  const [orders, setOrders] = useState<MyOrder[] | null>(null);
  const [archivedListingIds, setArchivedListingIds] = useState<Set<string>>(new Set());
  const [archivedOrderIds, setArchivedOrderIds] = useState<Set<string>>(new Set());
  const [showArchivedListings, setShowArchivedListings] = useState(false);
  const [showArchivedOrders, setShowArchivedOrders] = useState(false);
  const [archivedOfferIds, setArchivedOfferIds] = useState<Set<string>>(new Set());
  const [showArchivedOffers, setShowArchivedOffers] = useState(false);
  const [archiveError, setArchiveError] = useState<string | null>(null);
  const [invoiceBusyId, setInvoiceBusyId] = useState<string | null>(null);
  const [invoiceError, setInvoiceError] = useState<string | null>(null);
  const [offers, setOffers] = useState<Offer[] | null>(null);
  const [offerBusyId, setOfferBusyId] = useState<string | null>(null);
  const [offerError, setOfferError] = useState<string | null>(null);
  const [counterOpenId, setCounterOpenId] = useState<string | null>(null);
  const [counterAmount, setCounterAmount] = useState('');
  // Clicking a listing reference in Orders/Offers expands the transaction's
  // own details in place, rather than leaving the tab for the listing page.
  const [expandedId, setExpandedId] = useState<string | null>(null);
  // Payouts manages its own open row, so a jump from the attention list is passed in separately.
  const [payoutsFocusId, setPayoutsFocusId] = useState<string | null>(null);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  function refreshOrders() {
    if (user) fetchMyOrders(user.id).then(setOrders);
  }

  async function handleDeleteListing(listingId: string) {
    if (!confirm("Delete this listing? This can't be undone.")) return;
    setArchiveError(null);
    try {
      await deleteListing(listingId);
      setMyListings((prev) => prev?.filter((l) => l.id !== listingId) ?? prev);
    } catch (err) {
      setArchiveError(err instanceof Error ? err.message : 'Could not delete that listing.');
    }
  }

  async function handleArchiveListing(listingId: string) {
    if (!user) return;
    setArchiveError(null);
    try {
      await archiveListing(user.id, listingId);
      setArchivedListingIds((prev) => new Set(prev).add(listingId));
    } catch (err) {
      setArchiveError(err instanceof Error ? err.message : 'Could not archive that listing.');
    }
  }

  async function handleUnarchiveListing(listingId: string) {
    if (!user) return;
    setArchiveError(null);
    try {
      await unarchiveListing(user.id, listingId);
      setArchivedListingIds((prev) => {
        const next = new Set(prev);
        next.delete(listingId);
        return next;
      });
    } catch (err) {
      setArchiveError(err instanceof Error ? err.message : 'Could not unarchive that listing.');
    }
  }

  async function handleArchiveOrder(orderId: string) {
    if (!user) return;
    setArchiveError(null);
    try {
      await archiveOrder(user.id, orderId);
      setArchivedOrderIds((prev) => new Set(prev).add(orderId));
    } catch (err) {
      setArchiveError(err instanceof Error ? err.message : 'Could not archive that order.');
    }
  }

  async function handleArchiveOffer(offerId: string) {
    if (!user) return;
    setArchiveError(null);
    try {
      await archiveOffer(user.id, offerId);
      setArchivedOfferIds((prev) => new Set(prev).add(offerId));
    } catch (err) {
      setArchiveError(err instanceof Error ? err.message : 'Could not archive that offer.');
    }
  }

  async function handleUnarchiveOffer(offerId: string) {
    if (!user) return;
    setArchiveError(null);
    try {
      await unarchiveOffer(user.id, offerId);
      setArchivedOfferIds((prev) => {
        const next = new Set(prev);
        next.delete(offerId);
        return next;
      });
    } catch (err) {
      setArchiveError(err instanceof Error ? err.message : 'Could not unarchive that offer.');
    }
  }

  async function handleUnarchiveOrder(orderId: string) {
    if (!user) return;
    setArchiveError(null);
    try {
      await unarchiveOrder(user.id, orderId);
      setArchivedOrderIds((prev) => {
        const next = new Set(prev);
        next.delete(orderId);
        return next;
      });
    } catch (err) {
      setArchiveError(err instanceof Error ? err.message : 'Could not unarchive that order.');
    }
  }

  async function buildInvoiceQuote(inv: MyOrder, buyerName: string): Promise<Quote> {
    const listings = await fetchOrderListings(inv.id);
    const single = listings.length === 1;
    return {
      reference: `RLY-INV-${inv.id.slice(0, 8).toUpperCase()}`,
      // A negotiated invoice price can differ from the listed prices, so the
      // agreed total is the subtotal and individual lines show as included.
      lines: listings.map((l) => ({ ...listingToQuoteLine(l), price: single ? inv.amount : null })),
      subtotal: inv.amount,
      currency: inv.currency,
      serviceFee: inv.buyerFeeAmount > 0 ? inv.buyerFeeAmount : buyerServiceFee(inv.amount),
      checkoutUrl: `${window.location.origin}/checkout/order/${inv.id}`,
      invoiceFor: buyerName,
      lotTitle: single ? undefined : inv.title,
    };
  }

  function handlePayInvoice(invoice: MyOrder) {
    navigate(`/checkout/order/${invoice.id}`);
  }

  async function handleCancelInvoice(invoiceId: string) {
    setInvoiceError(null);
    setInvoiceBusyId(invoiceId);
    try {
      await cancelCustomOrder(invoiceId);
      refreshOrders();
    } catch (err) {
      setInvoiceError(err instanceof Error ? err.message : 'Could not cancel that invoice.');
    } finally {
      setInvoiceBusyId(null);
    }
  }

  function refreshOffers() {
    if (user) fetchMyOffers(user.id).then(setOffers);
  }

  async function handleAcceptOffer(offerId: string) {
    setOfferError(null);
    setOfferBusyId(offerId);
    try {
      await acceptOffer(offerId);
      refreshOffers();
      refreshOrders();
    } catch (err) {
      setOfferError(err instanceof Error ? err.message : 'Could not accept that offer.');
    } finally {
      setOfferBusyId(null);
    }
  }

  async function handleDeclineOffer(offerId: string) {
    setOfferError(null);
    setOfferBusyId(offerId);
    try {
      await declineOffer(offerId);
      refreshOffers();
    } catch (err) {
      setOfferError(err instanceof Error ? err.message : 'Could not decline that offer.');
    } finally {
      setOfferBusyId(null);
    }
  }

  async function handleWithdrawOffer(offerId: string) {
    setOfferError(null);
    setOfferBusyId(offerId);
    try {
      await withdrawOffer(offerId);
      refreshOffers();
    } catch (err) {
      setOfferError(err instanceof Error ? err.message : 'Could not withdraw that offer.');
    } finally {
      setOfferBusyId(null);
    }
  }

  async function handleSendCounter(offerId: string) {
    setOfferError(null);
    if (!(Number(counterAmount) > 0)) {
      setOfferError('Enter a counter amount greater than zero.');
      return;
    }
    setOfferBusyId(offerId);
    try {
      await counterOffer(offerId, Number(counterAmount));
      setCounterOpenId(null);
      setCounterAmount('');
      refreshOffers();
    } catch (err) {
      setOfferError(err instanceof Error ? err.message : 'Could not send that counter-offer.');
    } finally {
      setOfferBusyId(null);
    }
  }

  async function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !user) return;
    setAvatarError(null);
    setAvatarUploading(true);
    try {
      await uploadAvatar(user.id, file);
      await refreshProfile();
    } catch (err) {
      setAvatarError(err instanceof Error ? err.message : 'Could not upload that picture.');
    } finally {
      setAvatarUploading(false);
    }
  }

  function refreshMessages() {
    if (user) fetchMessageThreads(user.id).then(setMessages);
  }

  useEffect(() => {
    if (!user) return;
    fetchListingsBySeller(user.id).then(setMyListings);
    fetchSavedListings(user.id).then(setSaved);
    fetchMyOrders(user.id).then(setOrders);
    fetchMyOffers(user.id).then(setOffers);
    fetchMessageThreads(user.id).then(setMessages);
    fetchArchivedListingIds(user.id).then(setArchivedListingIds);
    fetchArchivedOrderIds(user.id).then(setArchivedOrderIds);
    fetchArchivedOfferIds(user.id).then(setArchivedOfferIds);
  }, [user]);

  // The nav badge and the "needs your attention" list are derived from the
  // same orders/offers/messages this page changes, so re-check whenever any of
  // them is reloaded after the user acts (approve a refund, read a thread…).
  const { items: actionItems, refresh: refreshActionItems } = useActionItems();
  useEffect(() => {
    if (orders && offers && messages) refreshActionItems();
  }, [orders, offers, messages, refreshActionItems]);

  if (authLoading) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="animate-spin text-[var(--color-ink-soft)]" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/" replace />;
  }

  // Once an accepted offer's invoice is actually paid, it's a completed
  // sale living in the Orders tab now — no longer something to act on or
  // track here.
  const visibleOffers = offers?.filter((o) => !(o.status === 'accepted' && o.orderPaid)) ?? null;
  const roleOffers = visibleOffers?.filter((o) => o.role === viewRole) ?? [];
  const actionCounts = actionCountsByTab(actionItems);

  // Jumps from a "needs your attention" row to the exact place it's dealt with:
  // the right tab, buy/sell side, and the order or offer opened in place.
  function handleActionSelect(item: ActionItem) {
    const target = item.target;
    if (!target) return;
    if (target.role) setViewRole(target.role);
    setTab(target.tab);
    setPayoutsFocusId(target.tab === 'Payouts' ? (target.itemId ?? null) : null);
    if (target.itemId) {
      setExpandedId(target.itemId);
      // Make sure it isn't tucked away under "Show archived".
      if (archivedOrderIds.has(target.itemId)) setShowArchivedOrders(true);
      if (archivedOfferIds.has(target.itemId)) setShowArchivedOffers(true);
    }
    requestAnimationFrame(() =>
      document.getElementById('account-tabs')?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
    );
  }
  const activeRoleOffers = roleOffers.filter((o) => !archivedOfferIds.has(o.id));
  const archivedOfferCount = roleOffers.length - activeRoleOffers.length;
  const shownOffers = showArchivedOffers ? roleOffers : activeRoleOffers;

  // Where a listing card should actually take you: wherever that listing's
  // sale currently lives — an unpaid invoice, an order awaiting payment, a
  // paid-out sale, or an open offer — rather than always the bare listing
  // page. null means "nothing in flight", so it just opens the listing.
  function followListing(e: React.MouseEvent, l: Listing) {
    const go = listingDestination(l);
    if (!go) return;
    e.preventDefault();
    e.stopPropagation();
    go();
  }

  function listingDestination(l: Listing): (() => void) | null {
    const order = (orders ?? []).find(
      (o) =>
        o.role === 'seller' &&
        o.status !== 'cancelled' &&
        (o.listingId === l.id || (!!l.bundleId && o.bundleId === l.bundleId)),
    );
    if (order) {
      const nextTab: (typeof TABS)[number] =
        order.status === 'pending' ? 'Offers' : order.status === 'paid' && order.transferStatus === 'pending' ? 'Orders' : 'Payouts';
      return () => {
        setViewRole('seller');
        setTab(nextTab);
        setExpandedId(order.id);
        window.scrollTo({ top: 0 });
      };
    }
    const offer = (offers ?? []).find((o) => o.role === 'seller' && o.listingId === l.id && o.status === 'pending');
    if (offer) {
      return () => {
        setViewRole('seller');
        setTab('Offers');
        setExpandedId(offer.id);
        window.scrollTo({ top: 0 });
      };
    }
    return null;
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
      <div className="flex items-center gap-4">
        <button
          onClick={() => avatarInputRef.current?.click()}
          disabled={avatarUploading}
          aria-label="Change profile picture"
          className="group relative h-14 w-14 shrink-0 rounded-full disabled:opacity-70"
        >
          <Avatar name={profile?.name ?? user.email ?? '?'} avatarUrl={profile?.avatar_url} className="h-14 w-14 text-xl" />
          <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/0 text-transparent transition group-hover:bg-black/40 group-hover:text-white">
            {avatarUploading ? <Loader2 size={16} className="animate-spin" /> : <Camera size={16} />}
          </span>
          <input
            ref={avatarInputRef}
            type="file"
            accept="image/*"
            onChange={handleAvatarChange}
            className="hidden"
          />
        </button>
        <div>
          <div className="flex items-center gap-1.5 text-xl font-medium">
            {profile?.name ?? user.email}{' '}
            {profile?.verified && <BadgeCheck size={16} className="text-[var(--color-moss-dark)]" />}
          </div>
          <p className="text-sm text-[var(--color-ink-soft)]">
            {profile?.club ? `${profile.club}` : user.email}
          </p>
          {avatarError && <p role="alert" className="mt-1 text-xs text-[var(--color-brand-dark)]">{avatarError}</p>}
        </div>
      </div>

      <ActionRequiredPanel items={actionItems} onSelect={handleActionSelect} />

      <div
        id="account-tabs"
        className="mt-6 flex scroll-mt-20 flex-wrap gap-2 sm:mt-8 sm:gap-x-6 sm:gap-y-0 sm:border-b sm:border-[var(--color-line)]"
      >
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => {
              setTab(t);
              setPayoutsFocusId(null);
            }}
            className={`whitespace-nowrap rounded-full border px-3.5 py-1.5 text-sm font-medium transition sm:-mb-px sm:rounded-none sm:border-0 sm:border-b-2 sm:px-0 sm:pb-3 sm:pt-0 ${
              tab === t
                ? 'border-[var(--color-ink)] bg-[var(--color-ink)] text-white sm:bg-transparent sm:border-[var(--color-brand)] sm:text-[var(--color-ink)]'
                : 'border-[var(--color-line)] text-[var(--color-ink-soft)] hover:text-[var(--color-ink)] sm:border-transparent'
            }`}
          >
            {t}
            {(actionCounts[t as ActionTab] ?? 0) > 0 && (
              <span className="ml-1.5 rounded-full bg-[var(--color-brand-dark)] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                <span aria-hidden="true">{actionCounts[t as ActionTab]}</span>
                <span className="sr-only"> need attention</span>
              </span>
            )}
          </button>
        ))}
      </div>

      <div className="mt-8">
        {tab === 'My listings' &&
          (myListings === null ? (
            <Loader2 className="mx-auto animate-spin text-[var(--color-ink-soft)]" />
          ) : myListings.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-[var(--color-line)] py-16 text-center text-[var(--color-ink-soft)]">
              <PackagePlus size={28} />
              <p>You haven't listed anything yet.</p>
              <Link
                to="/sell"
                className="rounded-full bg-[var(--color-ink)] px-4 py-2 text-sm font-medium text-white hover:bg-black"
              >
                Sell equipment
              </Link>
            </div>
          ) : (
            <div>
              <div className="mb-5 flex justify-end gap-2">
                <Link
                  to="/sell"
                  className="flex items-center gap-1.5 rounded-full bg-[var(--color-ink)] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-black"
                >
                  <PackagePlus size={13} /> Sell equipment
                </Link>
                <Link
                  to="/sell/club-gear/new"
                  className="flex items-center gap-1.5 rounded-full border border-[var(--color-line)] px-3.5 py-1.5 text-xs font-medium text-[var(--color-ink-soft)] hover:border-[var(--color-ink)] hover:text-[var(--color-ink)]"
                >
                  <Boxes size={13} /> List club gear
                </Link>
              </div>
              {archiveError && <p role="alert" className="mb-3 text-sm text-[var(--color-brand-dark)]">{archiveError}</p>}
              {(() => {
                const visible = myListings.filter((l) => !archivedListingIds.has(l.id));
                const archived = myListings.filter((l) => archivedListingIds.has(l.id));
                return (
                  <>
                    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                      {visible.map((l) => (
                        <div key={l.id} className="relative">
                          <div onClickCapture={(e) => followListing(e, l)}>
                            <ListingCard listing={l} />
                          </div>
                          <ListingActionsMenu
                            listing={l}
                            isArchived={false}
                            onArchive={handleArchiveListing}
                            onUnarchive={handleUnarchiveListing}
                            onDelete={handleDeleteListing}
                          />
                        </div>
                      ))}
                    </div>
                    {archived.length > 0 && (
                      <div className="mt-6">
                        <button
                          onClick={() => setShowArchivedListings((v) => !v)}
                          className="text-xs font-medium text-[var(--color-ink-soft)] hover:text-[var(--color-ink)]"
                        >
                          {showArchivedListings ? 'Hide' : 'Show'} archived ({archived.length})
                        </button>
                        {showArchivedListings && (
                          <div className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                            {archived.map((l) => (
                              <div key={l.id} className="relative opacity-70">
                                <div onClickCapture={(e) => followListing(e, l)}>
                                  <ListingCard listing={l} />
                                </div>
                                <ListingActionsMenu
                                  listing={l}
                                  isArchived
                                  onArchive={handleArchiveListing}
                                  onUnarchive={handleUnarchiveListing}
                                  onDelete={handleDeleteListing}
                                />
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
          ))}

        {tab === 'Saved' &&
          (saved === null ? (
            <Loader2 className="mx-auto animate-spin text-[var(--color-ink-soft)]" />
          ) : saved.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--color-line)] py-16 text-center text-[var(--color-ink-soft)]">
              Nothing saved yet — tap the heart on a real listing to keep it here.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {saved.map((l) => (
                <ListingCard key={l.id} listing={l} />
              ))}
            </div>
          ))}
        {tab === 'Saved' && user && <SavedSearches userId={user.id} />}
        {tab === 'Saved' && user && <SavedFitAlerts userId={user.id} />}

        {tab === 'Messages' && user && (
          <MessagesInbox userId={user.id} threads={messages} onThreadsChanged={refreshMessages} />
        )}

        {tab === 'Offers' && (
          <div>
            <RoleToggle value={viewRole} onChange={setViewRole} />

            <div className="mb-8">
              <h3 className="mb-3 text-sm font-medium text-[var(--color-ink-soft)]">
                {viewRole === 'buyer' ? 'To pay' : 'Invoices sent'}
              </h3>
              {orders === null ? (
                <Loader2 className="mx-auto animate-spin text-[var(--color-ink-soft)]" />
              ) : (
                <>
                  {invoiceError && (
                    <p role="alert" className="mb-3 rounded-xl bg-[var(--color-brand-soft)] px-4 py-2 text-sm text-[var(--color-brand-dark)]">
                      {invoiceError}
                    </p>
                  )}
                  {orders.filter((o) => o.role === viewRole && o.status === 'pending').length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-[var(--color-line)] py-10 text-center text-sm text-[var(--color-ink-soft)]">
                      {viewRole === 'buyer'
                        ? 'No invoices waiting on you.'
                        : "You haven't sent an invoice yet — send one from a club gear lot you own."}
                    </div>
                  ) : (
                    <div className="divide-y divide-[var(--color-line)] rounded-2xl border border-[var(--color-line)] bg-[var(--color-paper-raised)]">
                      {orders
                        .filter((o) => o.role === viewRole && o.status === 'pending')
                        .map((inv) => {
                          const expanded = expandedId === inv.id;
                          const link = inv.listingId
                            ? `/listing/${inv.listingId}`
                            : inv.bundleId
                              ? `/club-gear/${inv.bundleId}`
                              : null;
                          return (
                            <div key={inv.id} className="p-4">
                              <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
                                <button
                                  onClick={() => setExpandedId(expanded ? null : inv.id)}
                                  className="flex min-w-0 basis-full items-center gap-2 text-left sm:flex-1 sm:basis-0"
                                >
                                  <ChevronDown
                                    size={14}
                                    className={`shrink-0 text-[var(--color-ink-soft)] transition-transform ${
                                      expanded ? 'rotate-180' : ''
                                    }`}
                                  />
                                  <span className="min-w-0 flex-1">
                                    <ListingRefRow
                                      title={inv.title}
                                      photos={inv.photos}
                                      sport={inv.sport}
                                      location={inv.location}
                                      country={inv.country}
                                    />
                                  </span>
                                </button>
                                <div className="mr-auto shrink-0 pl-6 sm:mr-0 sm:pl-0 sm:text-right">
                                  <p className="text-base font-medium">{formatPrice(inv.amount, inv.currency)}</p>
                                  <p className="text-sm text-[var(--color-ink-soft)]">
                                    {viewRole === 'buyer' ? 'from' : 'to'} {inv.counterpartyName} ·{' '}
                                    {timeAgo(inv.createdAt.slice(0, 10))}
                                  </p>
                                </div>
                                <QuoteButton
                                  compact
                                  buildQuote={() =>
                                    buildInvoiceQuote(inv, viewRole === 'buyer' ? (profile?.name ?? 'the buyer') : inv.counterpartyName)
                                  }
                                />
                                {viewRole === 'buyer' ? (
                                  <div className="flex shrink-0 gap-2">
                                    <button
                                      onClick={() => handlePayInvoice(inv)}
                                      disabled={invoiceBusyId === inv.id}
                                      className="flex items-center gap-1.5 rounded-full bg-[var(--color-ink)] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-black disabled:opacity-60"
                                    >
                                      {invoiceBusyId === inv.id ? (
                                        <Loader2 size={13} className="animate-spin" />
                                      ) : (
                                        <CreditCard size={13} />
                                      )}
                                      Pay now
                                    </button>
                                    <button
                                      onClick={() => handleCancelInvoice(inv.id)}
                                      disabled={invoiceBusyId === inv.id}
                                      className="rounded-full border border-[var(--color-line)] px-3.5 py-1.5 text-xs font-medium text-[var(--color-ink-soft)] hover:border-[var(--color-ink)] hover:text-[var(--color-ink)] disabled:opacity-60"
                                    >
                                      Decline
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    onClick={() => handleCancelInvoice(inv.id)}
                                    disabled={invoiceBusyId === inv.id}
                                    className="flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--color-line)] px-3.5 py-1.5 text-xs font-medium text-[var(--color-ink-soft)] hover:border-[var(--color-ink)] hover:text-[var(--color-ink)] disabled:opacity-60"
                                  >
                                    {invoiceBusyId === inv.id ? (
                                      <Loader2 size={13} className="animate-spin" />
                                    ) : (
                                      <X size={13} />
                                    )}
                                    Cancel
                                  </button>
                                )}
                              </div>
                              {expanded && (
                                <TransactionDetails
                                  id={inv.id}
                                  createdAt={inv.createdAt}
                                  amount={inv.amount}
                                  currency={inv.currency}
                                  counterpartyName={inv.counterpartyName}
                                  role={viewRole}
                                  statusLabel={viewRole === 'buyer' ? 'Awaiting your payment' : 'Awaiting payment'}
                                  statusTone={viewRole === 'buyer' ? 'brand' : 'neutral'}
                                  platformFeeAmount={inv.platformFeeAmount}
                                  buyerFeeAmount={inv.buyerFeeAmount}
                                  listingLink={link}
                                />
                              )}
                            </div>
                          );
                        })}
                    </div>
                  )}
                </>
              )}
            </div>

            <div>
              <h3 className="mb-3 text-sm font-medium text-[var(--color-ink-soft)]">Offers</h3>
              {visibleOffers === null ? (
                <Loader2 className="mx-auto animate-spin text-[var(--color-ink-soft)]" />
              ) : shownOffers.length === 0 ? (
                <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-[var(--color-line)] py-16 text-center text-[var(--color-ink-soft)]">
                  <Tag size={28} />
                  <p>
                    {viewRole === 'buyer'
                      ? 'No offers yet — make one from a listing.'
                      : 'No offers yet — wait for one on your listings.'}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {offerError && (
                    <p role="alert" className="rounded-xl bg-[var(--color-brand-soft)] px-4 py-2 text-sm text-[var(--color-brand-dark)]">
                      {offerError}
                    </p>
                  )}
                  <div className="divide-y divide-[var(--color-line)] rounded-2xl border border-[var(--color-line)] bg-[var(--color-paper-raised)]">
                    {shownOffers
                      .map((offer) => {
                  const isArchivedOffer = archivedOfferIds.has(offer.id);
                  const canArchiveOffer = offer.status === 'declined' || offer.status === 'withdrawn';
                  const myTurn = offer.status === 'pending' && offer.proposedBy !== offer.role;
                  const myOwnProposal = offer.status === 'pending' && offer.proposedBy === offer.role;
                  const expanded = expandedId === offer.id;
                  const listingLink = `/listing/${offer.listingId}`;
                  return (
                    <div key={offer.id} className={`p-4 ${isArchivedOffer ? 'opacity-70' : ''}`}>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
                        <button
                          onClick={() => setExpandedId(expanded ? null : offer.id)}
                          className="flex min-w-0 basis-full items-start gap-2 text-left sm:flex-1 sm:basis-0"
                        >
                          <ChevronDown
                            size={14}
                            className={`mt-1 shrink-0 text-[var(--color-ink-soft)] transition-transform ${
                              expanded ? 'rotate-180' : ''
                            }`}
                          />
                          <span className="min-w-0 flex-1">
                          <ListingRefRow
                            title={offer.listingTitle}
                            photos={offer.photos}
                            sport={offer.sport}
                            location={offer.location}
                            country={offer.country}
                          />
                          <p className="mt-1.5 text-xs text-[var(--color-ink-soft)]">
                            {offer.status === 'pending' ? (
                              <Badge tone={myTurn ? 'brand' : 'neutral'}>
                                {myTurn ? 'Your turn' : `Waiting on ${offer.counterpartyName.split(' ')[0]}`}
                              </Badge>
                            ) : (
                              <Badge tone={offer.status === 'accepted' ? 'moss' : 'neutral'}>
                                {offer.status === 'accepted'
                                  ? 'Accepted'
                                  : offer.status === 'declined'
                                    ? 'Declined'
                                    : 'Withdrawn'}
                              </Badge>
                            )}
                          </p>
                          {offer.message && (
                            <p className="mt-1 text-xs text-[var(--color-ink-soft)]/80">"{offer.message}"</p>
                          )}
                          </span>
                        </button>
                        <div className="mr-auto shrink-0 pl-6 sm:mr-0 sm:pl-0 sm:text-right">
                          <p className="text-base font-medium">{formatPrice(offer.amount, offer.currency)}</p>
                          <p className="text-sm text-[var(--color-ink-soft)]">
                            {offer.role === 'buyer' ? 'to' : 'from'} {offer.counterpartyName} ·{' '}
                            {timeAgo(offer.updatedAt.slice(0, 10))}
                          </p>
                        </div>
                        <div className="flex shrink-0 gap-2">
                          {myTurn && (
                            <>
                              <button
                                onClick={() => handleAcceptOffer(offer.id)}
                                disabled={offerBusyId === offer.id}
                                className="flex items-center gap-1.5 rounded-full bg-[var(--color-ink)] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-black disabled:opacity-60"
                              >
                                {offerBusyId === offer.id ? (
                                  <Loader2 size={13} className="animate-spin" />
                                ) : (
                                  <Check size={13} />
                                )}
                                Accept
                              </button>
                              <button
                                onClick={() =>
                                  setCounterOpenId(counterOpenId === offer.id ? null : offer.id)
                                }
                                disabled={offerBusyId === offer.id}
                                className="rounded-full border border-[var(--color-line)] px-3.5 py-1.5 text-xs font-medium text-[var(--color-ink-soft)] hover:border-[var(--color-ink)] hover:text-[var(--color-ink)] disabled:opacity-60"
                              >
                                Counter
                              </button>
                              <button
                                onClick={() => handleDeclineOffer(offer.id)}
                                disabled={offerBusyId === offer.id}
                                className="rounded-full border border-[var(--color-line)] px-3.5 py-1.5 text-xs font-medium text-[var(--color-ink-soft)] hover:border-[var(--color-ink)] hover:text-[var(--color-ink)] disabled:opacity-60"
                              >
                                Decline
                              </button>
                            </>
                          )}
                          {myOwnProposal && (
                            <button
                              onClick={() => handleWithdrawOffer(offer.id)}
                              disabled={offerBusyId === offer.id}
                              className="flex items-center gap-1.5 rounded-full border border-[var(--color-line)] px-3.5 py-1.5 text-xs font-medium text-[var(--color-ink-soft)] hover:border-[var(--color-ink)] hover:text-[var(--color-ink)] disabled:opacity-60"
                            >
                              {offerBusyId === offer.id ? (
                                <Loader2 size={13} className="animate-spin" />
                              ) : (
                                <X size={13} />
                              )}
                              Withdraw
                            </button>
                          )}
                          {offer.status === 'accepted' && (
                            <button
                              onClick={() => setTab('Orders')}
                              className="rounded-full border border-[var(--color-line)] px-3.5 py-1.5 text-xs font-medium text-[var(--color-ink-soft)] hover:border-[var(--color-ink)] hover:text-[var(--color-ink)]"
                            >
                              View order
                            </button>
                          )}
                          {isArchivedOffer ? (
                            <button
                              onClick={() => handleUnarchiveOffer(offer.id)}
                              title="Unarchive — bring it back to Offers"
                              className="flex items-center gap-1 rounded-full border border-[var(--color-line)] px-2.5 py-1.5 text-xs font-medium text-[var(--color-ink-soft)] hover:border-[var(--color-ink)] hover:text-[var(--color-ink)]"
                            >
                              <ArchiveRestore size={13} />
                            </button>
                          ) : (
                            canArchiveOffer && (
                              <button
                                onClick={() => handleArchiveOffer(offer.id)}
                                title="Archive — hides it from this list, keeps the record"
                                className="flex items-center gap-1 rounded-full border border-[var(--color-line)] px-2.5 py-1.5 text-xs font-medium text-[var(--color-ink-soft)] hover:border-[var(--color-ink)] hover:text-[var(--color-ink)]"
                              >
                                <Archive size={13} />
                              </button>
                            )
                          )}
                        </div>
                      </div>

                      {counterOpenId === offer.id && (
                        <div className="ml-14 mt-3 flex items-center gap-2">
                          <input
                            type="number"
                            min={0}
                            step="0.01"
                            autoFocus
                            value={counterAmount}
                            onChange={(e) => setCounterAmount(e.target.value)}
                            placeholder={`Counter (${offer.currency})`}
                            className="w-40 rounded-lg border border-[var(--color-line)] bg-[var(--color-paper)] px-3 py-1.5 text-sm outline-none focus:border-[var(--color-ink-soft)]"
                          />
                          <button
                            onClick={() => handleSendCounter(offer.id)}
                            disabled={offerBusyId === offer.id}
                            className="rounded-full bg-[var(--color-ink)] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-black disabled:opacity-60"
                          >
                            Send counter
                          </button>
                          <button
                            onClick={() => {
                              setCounterOpenId(null);
                              setCounterAmount('');
                            }}
                            className="text-xs text-[var(--color-ink-soft)] hover:text-[var(--color-ink)]"
                          >
                            Cancel
                          </button>
                        </div>
                      )}

                      {expanded &&
                        (() => {
                          // Same "where is this right now" story as the order
                          // trackers — a sent offer either sits waiting on one
                          // side or has already resolved one of three ways.
                          const offerSteps: TrackerStep[] = [
                            { label: 'Offer sent', timestamp: offer.createdAt },
                            offer.status === 'pending'
                              ? {
                                  label: myTurn ? 'Your turn to respond' : `Waiting on ${offer.counterpartyName.split(' ')[0]}`,
                                  state: 'current',
                                }
                              : {
                                  label:
                                    offer.status === 'accepted'
                                      ? 'Accepted'
                                      : offer.status === 'declined'
                                        ? 'Declined'
                                        : 'Withdrawn',
                                  timestamp: offer.updatedAt,
                                  state: offer.status === 'accepted' ? 'done' : 'error',
                                },
                          ];
                          return (
                        <TransactionDetails
                          id={offer.id}
                          createdAt={offer.createdAt}
                          amount={offer.amount}
                          currency={offer.currency}
                          counterpartyName={offer.counterpartyName}
                          role={offer.role}
                          statusLabel={
                            offer.status === 'pending'
                              ? myTurn
                                ? 'Your turn to respond'
                                : `Waiting on ${offer.counterpartyName.split(' ')[0]}`
                              : offer.status === 'accepted'
                                ? 'Accepted'
                                : offer.status === 'declined'
                                  ? 'Declined'
                                  : 'Withdrawn'
                          }
                          statusTone={
                            offer.status === 'pending'
                              ? myTurn
                                ? 'brand'
                                : 'neutral'
                              : offer.status === 'accepted'
                                ? 'moss'
                                : 'neutral'
                          }
                          listingLink={listingLink}
                          steps={offerSteps}
                          extra={
                            <div>
                              <p className="font-medium text-[var(--color-ink)]">Proposed by</p>
                              <p>
                                {offer.proposedBy === offer.role
                                  ? 'You'
                                  : offer.counterpartyName.split(' ')[0]}
                                {offer.updatedAt !== offer.createdAt &&
                                  ` · last updated ${formatDateTime(offer.updatedAt)}`}
                              </p>
                            </div>
                          }
                        />
                          );
                        })()}
                    </div>
                  );
                })}
                  </div>
                </div>
              )}
              {archivedOfferCount > 0 && (
                <button
                  onClick={() => setShowArchivedOffers((v) => !v)}
                  className="mt-4 text-xs font-medium text-[var(--color-ink-soft)] hover:text-[var(--color-ink)]"
                >
                  {showArchivedOffers ? 'Hide' : 'Show'} archived ({archivedOfferCount})
                </button>
              )}
            </div>
          </div>
        )}

        {tab === 'Orders' &&
          (() => {
            const baseEligible = (o: MyOrder) =>
              o.role === viewRole &&
              (o.status === 'paid' || o.status === 'refunded') &&
              // A sale stays here until the money has actually landed —
              // only then does it move on to Payouts.
              (viewRole === 'buyer' || (o.status === 'paid' && o.transferStatus === 'pending'));
            const eligible = orders?.filter(baseEligible) ?? [];
            const visible = eligible.filter((o) => !archivedOrderIds.has(o.id));
            const archivedCount = eligible.length - visible.length;
            const shown = showArchivedOrders ? eligible : visible;
            return (
              <div>
                <RoleToggle value={viewRole} onChange={setViewRole} />

                {archiveError && <p role="alert" className="mb-3 text-sm text-[var(--color-brand-dark)]">{archiveError}</p>}

                {orders === null ? (
                  <Loader2 className="mx-auto animate-spin text-[var(--color-ink-soft)]" />
                ) : shown.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[var(--color-line)] py-10 text-center text-sm text-[var(--color-ink-soft)]">
                    {viewRole === 'buyer'
                      ? 'Nothing bought yet.'
                      : 'Nothing awaiting payment — sales move to Payouts once you\'ve been paid.'}
                  </div>
                ) : (
                  <div className="divide-y divide-[var(--color-line)] rounded-2xl border border-[var(--color-line)] bg-[var(--color-paper-raised)]">
                    {shown.map((inv) => {
                      const link = inv.listingId
                        ? `/listing/${inv.listingId}`
                        : inv.bundleId
                          ? `/club-gear/${inv.bundleId}`
                          : null;
                      const payout = inv.amount - inv.platformFeeAmount;
                      const expanded = expandedId === inv.id;
                      const isArchived = archivedOrderIds.has(inv.id);
                      // A refund issued before any payout leaves transferStatus
                      // stuck at 'pending' forever — status alone settles it.
                      const canArchive = inv.transferStatus !== 'pending' || inv.status === 'refunded';
                      return (
                        <div key={inv.id} className={`relative p-4 ${isArchived ? 'opacity-70' : ''}`}>
                          <button
                            onClick={() => setExpandedId(expanded ? null : inv.id)}
                            className="flex w-full flex-wrap items-center gap-x-4 gap-y-2 pr-12 text-left sm:flex-nowrap sm:pr-20"
                          >
                            <ChevronDown
                              size={14}
                              className={`shrink-0 text-[var(--color-ink-soft)] transition-transform ${
                                expanded ? 'rotate-180' : ''
                              }`}
                            />
                            <div className="min-w-0 flex-1">
                              <ListingRefRow
                                title={inv.title}
                                photos={inv.photos}
                                sport={inv.sport}
                                location={inv.location}
                                country={inv.country}
                              />
                              {viewRole === 'seller' && (
                                <p className="mt-1 text-xs text-[var(--color-ink-soft)]/80">
                                  −{formatPrice(inv.platformFeeAmount, inv.currency)} commission ={' '}
                                  <span className="font-medium text-[var(--color-moss-dark)]">
                                    {formatPrice(payout, inv.currency)} payout
                                  </span>
                                </p>
                              )}
                              <p className="mt-1 flex items-center gap-1 text-xs text-[var(--color-ink-soft)]/80">
                                <Truck size={11} className="shrink-0" />
                                {inv.deliveryMethod
                                  ? `${METHOD_LABEL[inv.deliveryMethod]}${inv.trackingReference ? ` · ${inv.trackingReference}` : ''}`
                                  : inv.deliveryNotes
                                    ? inv.deliveryNotes.length > 40
                                      ? `${inv.deliveryNotes.slice(0, 40)}…`
                                      : inv.deliveryNotes
                                    : 'Delivery not yet arranged'}
                              </p>
                            </div>
                            <div className="w-full shrink-0 pl-7 sm:w-auto sm:pl-0 sm:text-right">
                              <p className="text-base font-medium">
                                {formatPrice(inv.amount, inv.currency)}
                                {inv.status === 'refunded' && (
                                  <span className="ml-1.5 text-sm font-normal text-[var(--color-brand-dark)]">
                                    Refunded
                                  </span>
                                )}
                              </p>
                              {inv.refundStatus === 'pending' && (
                                <span className="mt-1 inline-block rounded-full bg-[var(--color-brand-dark)] px-3 py-1 text-xs font-semibold text-white">
                                  {viewRole === 'seller' ? 'Refund requested — respond' : 'Refund requested'}
                                </span>
                              )}
                              <p className="mt-1 text-sm text-[var(--color-ink-soft)]">
                                {viewRole === 'buyer' ? 'from' : 'to'} {inv.counterpartyName} ·{' '}
                                {timeAgo(inv.createdAt.slice(0, 10))}
                              </p>
                            </div>
                          </button>
                          {isArchived ? (
                            <button
                              onClick={() => handleUnarchiveOrder(inv.id)}
                              title="Unarchive — bring it back to Orders"
                              className="absolute right-4 top-4 flex items-center gap-1 rounded-full border border-[var(--color-line)] px-2 py-1 text-xs font-medium text-[var(--color-ink-soft)] hover:border-[var(--color-ink)] hover:text-[var(--color-ink)]"
                            >
                              <ArchiveRestore size={12} />
                            </button>
                          ) : (
                            canArchive && (
                              <button
                                onClick={() => handleArchiveOrder(inv.id)}
                                title="Archive — hides it from this list, keeps the record"
                                className="absolute right-4 top-4 flex items-center gap-1 rounded-full border border-[var(--color-line)] px-2 py-1 text-xs font-medium text-[var(--color-ink-soft)] hover:border-[var(--color-ink)] hover:text-[var(--color-ink)]"
                              >
                                <Archive size={12} />
                              </button>
                            )
                          )}
                          {expanded && (
                            <TransactionDetails
                              id={inv.id}
                              createdAt={inv.createdAt}
                              amount={inv.amount}
                              currency={inv.currency}
                              counterpartyName={inv.counterpartyName}
                              role={viewRole}
                              statusLabel={inv.status === 'refunded' ? 'Refunded' : 'Paid'}
                              statusTone={inv.status === 'refunded' ? 'neutral' : 'moss'}
                              platformFeeAmount={inv.platformFeeAmount}
                                  buyerFeeAmount={inv.buyerFeeAmount}
                              listingLink={link}
                              steps={getDeliveryTrackerSteps(inv)}
                              extra={
                                <>
                                  {viewRole === 'buyer' && inv.status === 'paid' && (
                                    <OrderReviewSection order={inv} reviewerId={user.id} onSubmitted={refreshOrders} />
                                  )}
                                  <DeliveryPanel order={inv} onChanged={refreshOrders} />
                                  <RefundPanel order={inv} viewRole={viewRole} onChanged={refreshOrders} />
                                </>
                              }
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
                {archivedCount > 0 && (
                  <button
                    onClick={() => setShowArchivedOrders((v) => !v)}
                    className="mt-4 text-xs font-medium text-[var(--color-ink-soft)] hover:text-[var(--color-ink)]"
                  >
                    {showArchivedOrders ? 'Hide' : 'Show'} archived ({archivedCount})
                  </button>
                )}
              </div>
            );
          })()}

        {tab === 'Payouts' && (
          <PayoutsPanel
            key={payoutsFocusId ?? 'none'}
            initialExpandedId={payoutsFocusId}
            orders={orders}
            onOrdersChanged={refreshOrders}
            archivedOrderIds={archivedOrderIds}
            onArchive={handleArchiveOrder}
            onUnarchive={handleUnarchiveOrder}
          />
        )}

        {tab === 'Fit profile' && <FitProfileForm userId={user.id} />}
      </div>

    </div>
  );
}
