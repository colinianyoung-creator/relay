import { supabase } from '@/integrations/supabase/client';
import { LEGAL_DECLARATION_VERSION } from '@/lib/consent';
import type { Listing, Currency, FitProfile, ClubGearBundle, Seller, Sport, Condition, StorageCondition } from '@/types';

interface ListingRow {
  id: string;
  seller_id: string;
  title: string;
  sport: string;
  category: string;
  condition: string;
  bought_new_on: string | null;
  storage_condition: string | null;
  price: number | null;
  currency: string;
  description: string;
  measurements: { label: string; value: string }[];
  location: string;
  country: string;
  ships_internationally: boolean;
  featured: boolean;
  posted_at: string;
  seat_width_cm: number | null;
  seat_depth_cm: number | null;
  weight_capacity_kg: number | null;
  min_user_height_cm: number | null;
  max_user_height_cm: number | null;
  min_user_weight_kg: number | null;
  max_user_weight_kg: number | null;
  photos: string[] | null;
  fee_status: 'exempt' | 'pending' | 'paid';
  sold_at: string | null;
  bundle_id: string | null;
  sellable_individually: boolean;
  delivery_methods: ('collection' | 'courier' | 'freight')[] | null;
  seller_type: 'individual' | 'commercial' | null;
  legal_declaration_accepted: boolean;
  vat_relief_eligible: boolean;
  profiles: {
    id: string;
    name: string;
    club: string | null;
    verified: boolean;
    rating: number;
    sales_count: number;
    created_at: string;
    stripe_connect_charges_enabled: boolean;
    avatar_url: string | null;
  } | null;
}

function mapListing(row: ListingRow): Listing {
  const seller = row.profiles;
  return {
    id: row.id,
    title: row.title,
    sport: row.sport as Listing['sport'],
    category: row.category,
    condition: row.condition as Listing['condition'],
    boughtNewOn: row.bought_new_on,
    storageCondition: row.storage_condition as StorageCondition | null,
    price: row.price,
    currency: row.currency as Currency,
    description: row.description,
    measurements: row.measurements ?? [],
    location: row.location,
    country: row.country,
    shipsInternationally: row.ships_internationally,
    featured: row.featured,
    postedAt: row.posted_at,
    seatWidthCm: row.seat_width_cm ?? undefined,
    seatDepthCm: row.seat_depth_cm ?? undefined,
    weightCapacityKg: row.weight_capacity_kg ?? undefined,
    minUserHeightCm: row.min_user_height_cm ?? undefined,
    maxUserHeightCm: row.max_user_height_cm ?? undefined,
    minUserWeightKg: row.min_user_weight_kg ?? undefined,
    maxUserWeightKg: row.max_user_weight_kg ?? undefined,
    photos: row.photos ?? [],
    feeStatus: row.fee_status,
    soldAt: row.sold_at,
    bundleId: row.bundle_id,
    sellableIndividually: row.sellable_individually,
    deliveryMethods: row.delivery_methods?.length ? row.delivery_methods : ['courier'],
    sellerType: row.seller_type ?? undefined,
    legalDeclarationAccepted: row.legal_declaration_accepted,
    vatReliefEligible: row.vat_relief_eligible,
    seller: {
      id: seller?.id ?? row.seller_id,
      name: seller?.name ?? 'Relay member',
      verified: seller?.verified ?? false,
      club: seller?.club ?? undefined,
      rating: seller?.rating ?? 5,
      salesCount: seller?.sales_count ?? 0,
      memberSince: seller?.created_at ? seller.created_at.slice(0, 4) : '2026',
      payoutsEnabled: seller?.stripe_connect_charges_enabled ?? false,
      avatarUrl: seller?.avatar_url ?? null,
    },
  };
}

// Explicit FK name needed: listings->profiles is ambiguous to PostgREST
// because saved_listings also links the two tables indirectly.
const LISTING_SELECT =
  '*, profiles:profiles!listings_seller_id_fkey(id, name, club, verified, rating, sales_count, created_at, stripe_connect_charges_enabled, avatar_url)';

// Club-gear-only items (sellable_individually = false) are deliberately
// excluded here — they're only reachable/purchasable via their lot's own
// page, not through general browse/search. See fetchListingsBySeller below,
// which a seller uses to see everything they own, lot-only items included.
export async function fetchListings(): Promise<Listing[]> {
  const { data, error } = await supabase
    .from('listings')
    .select(LISTING_SELECT)
    .eq('sellable_individually', true)
    // Sold listings stay reachable by direct link (their own page still
    // shows "This listing has sold") but drop out of Browse itself, same as
    // any real marketplace — nobody wants to search through dead stock.
    .is('sold_at', null)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data as unknown as ListingRow[]).map(mapListing);
}

export async function fetchListing(id: string): Promise<Listing | null> {
  const { data, error } = await supabase
    .from('listings')
    .select(LISTING_SELECT)
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  return data ? mapListing(data as unknown as ListingRow) : null;
}

export async function fetchListingsBySeller(sellerId: string): Promise<Listing[]> {
  const { data, error } = await supabase
    .from('listings')
    .select(LISTING_SELECT)
    .eq('seller_id', sellerId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data as unknown as ListingRow[]).map(mapListing);
}

export type SellerType = 'individual' | 'commercial';

export interface NewListingInput {
  title: string;
  sport: string;
  category: string;
  condition: string;
  /** Month bought new as YYYY-MM-01, or null if not given. */
  boughtNewOn?: string | null;
  storageCondition?: string | null;
  price: number | null;
  currency: Currency;
  description: string;
  sellerType: SellerType;
  /** The ownership & safety declaration, ticked on the form. Required to publish; the database enforces it too. */
  legalDeclarationAccepted: boolean;
  /** Only meaningful when sellerType is 'commercial' — see 20261009123157_vat_relief.sql. */
  vatReliefEligible?: boolean;
  measurements: { label: string; value: string }[];
  location: string;
  country: string;
  shipsInternationally: boolean;
  deliveryMethods: ('collection' | 'courier' | 'freight')[];
  seatWidthCm?: number | null;
  seatDepthCm?: number | null;
  weightCapacityKg?: number | null;
  minUserHeightCm?: number | null;
  maxUserHeightCm?: number | null;
  minUserWeightKg?: number | null;
  maxUserWeightKg?: number | null;
  photos?: string[];
  /** Set once redeemPromoCode() has confirmed a claim — waives the posting fee same as a free listing. */
  feeWaived?: boolean;
}

export const LISTING_FEE_GBP = 9;
export const LAUNCH_PROMO_CODE = 'RELAY100';
export const LAUNCH_PROMO_CAP = 100;

/** Redeems the launch promo code for the current user — idempotent, capped server-side. */
export async function redeemPromoCode(code: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('redeem_promo_code', { p_code: code });
  if (error) throw error;
  return !!data;
}

/** Public claim count for the promo banner — works signed out too. */
export async function fetchPromoRedemptionCount(code: string): Promise<number> {
  const { data, error } = await supabase.rpc('promo_redemption_count', { p_code: code });
  if (error) throw error;
  return data ?? 0;
}

/** Fire-and-forget — a saved-search email failing must never block or fail a listing going live. */
function checkSavedSearches(listingIds: string[]): void {
  supabase.functions.invoke('check-saved-searches', { body: { listingIds } }).catch((err) => {
    console.error('check-saved-searches failed', err);
  });
}

export async function createListing(sellerId: string, input: NewListingInput): Promise<string> {
  // Free/donation listings never owe a fee; anything with a price starts
  // 'pending' and is invisible to everyone but the seller until Checkout
  // completes and the webhook confirms it.
  const feeStatus = input.price === null || input.feeWaived ? 'exempt' : 'pending';
  const { data, error } = await supabase
    .from('listings')
    .insert({
      seller_id: sellerId,
      title: input.title,
      sport: input.sport,
      category: input.category,
      condition: input.condition,
      bought_new_on: input.boughtNewOn ?? null,
      storage_condition: input.storageCondition ?? null,
      price: input.price,
      currency: input.currency,
      description: input.description,
      measurements: input.measurements,
      location: input.location,
      country: input.country,
      ships_internationally: input.shipsInternationally,
      delivery_methods: input.deliveryMethods,
      seat_width_cm: input.seatWidthCm ?? null,
      seat_depth_cm: input.seatDepthCm ?? null,
      weight_capacity_kg: input.weightCapacityKg ?? null,
      min_user_height_cm: input.minUserHeightCm ?? null,
      max_user_height_cm: input.maxUserHeightCm ?? null,
      min_user_weight_kg: input.minUserWeightKg ?? null,
      max_user_weight_kg: input.maxUserWeightKg ?? null,
      photos: input.photos ?? [],
      fee_status: feeStatus,
      seller_type: input.sellerType,
      vat_relief_eligible: input.sellerType === 'commercial' && !!input.vatReliefEligible,
      legal_declaration_accepted: input.legalDeclarationAccepted,
      legal_declaration_version: LEGAL_DECLARATION_VERSION,
    })
    .select('id')
    .single();
  if (error) throw error;
  // Free/donation listings are live immediately (no Stripe step) — a priced
  // listing's equivalent check happens in stripe-webhook once it's paid.
  if (feeStatus === 'exempt') checkSavedSearches([data.id]);
  return data.id;
}

export async function createListingCheckout(
  listingId: string,
  successUrl: string,
  cancelUrl: string,
): Promise<string> {
  const { data, error } = await supabase.functions.invoke('create-listing-checkout', {
    body: { listingId, successUrl, cancelUrl },
  });
  if (error) {
    // A non-2xx response doesn't populate `data` with the function's JSON
    // body — supabase-js puts it on `error.context` (the raw fetch
    // Response) instead, so the specific message has to be read from there.
    const context = (error as { context?: Response }).context;
    if (context && typeof context.json === 'function') {
      const body = await context.json().catch(() => null);
      if (body?.error) throw new Error(body.error);
    }
    throw error;
  }
  if (data?.error) throw new Error(data.error);
  return data.url as string;
}

/** Only ever called on a listing still in 'pending' — abandoning Checkout shouldn't leave a half-published listing behind. */
export async function deletePendingListing(listingId: string): Promise<void> {
  await supabase.from('listings').delete().eq('id', listingId).eq('fee_status', 'pending');
}

// Only ever allowed on a listing that's never sold — sold_at is set once
// by stripe-webhook and never cleared, even after a refund, so it's a
// permanent, reliable signal a real order exists for this listing. RLS
// already permits an owner to delete their own row outright, and several
// FKs (orders, messages, offers, reviews, saved_listings) cascade off
// listings.id — this guard is what stops that cascade from ever being
// able to reach a real order's payment/refund history.
export async function deleteListing(listingId: string): Promise<void> {
  const { error } = await supabase.from('listings').delete().eq('id', listingId).is('sold_at', null);
  if (error) throw error;
}

// Everything a seller can change after a listing has already gone live.
// Deliberately excludes fee_status/sold_at/buyer_id/bundle_id/seller_id/
// stripe_checkout_session_id/sellable_individually — those are set by the
// payment/sale flow, never by the seller editing their own listing. Price
// must stay in whatever free/paid category the listing started in (enforced
// by the caller); this function itself is just an explicit column
// allowlist, same trust model as createListing's insert. The `.is('sold_at',
// null)` guard stops a stale edit form from slipping a change through after
// the listing sells mid-edit.
export type EditableListingFields = Omit<NewListingInput, 'category'> & { category: string };

export async function updateListing(listingId: string, input: EditableListingFields): Promise<void> {
  const { error } = await supabase
    .from('listings')
    .update({
      title: input.title,
      sport: input.sport,
      category: input.category,
      condition: input.condition,
      bought_new_on: input.boughtNewOn ?? null,
      storage_condition: input.storageCondition ?? null,
      price: input.price,
      currency: input.currency,
      description: input.description,
      measurements: input.measurements,
      location: input.location,
      country: input.country,
      ships_internationally: input.shipsInternationally,
      delivery_methods: input.deliveryMethods,
      seat_width_cm: input.seatWidthCm ?? null,
      seat_depth_cm: input.seatDepthCm ?? null,
      weight_capacity_kg: input.weightCapacityKg ?? null,
      min_user_height_cm: input.minUserHeightCm ?? null,
      max_user_height_cm: input.maxUserHeightCm ?? null,
      min_user_weight_kg: input.minUserWeightKg ?? null,
      max_user_weight_kg: input.maxUserWeightKg ?? null,
      photos: input.photos ?? [],
      seller_type: input.sellerType,
      vat_relief_eligible: input.sellerType === 'commercial' && !!input.vatReliefEligible,
      // Only sent when ticked: a listing that predates the declaration gets
      // it recorded on its next edit; an already-accepted one is locked by a
      // database trigger, so re-sending changes nothing.
      ...(input.legalDeclarationAccepted
        ? { legal_declaration_accepted: true, legal_declaration_version: LEGAL_DECLARATION_VERSION }
        : {}),
    })
    .eq('id', listingId)
    .is('sold_at', null);
  if (error) throw error;
}

// --- Club gear listing (create a whole lot's listings + the bundle together) ---
// Distinct from createClubGearBundle below, which groups listings a seller
// already has up. This creates the listings and the bundle in one step, for
// a seller who's never listed any of it before. No posting fee for club
// gear lots (unlike a single listing) — Relay's commission on a lot-sized
// sale already far exceeds what a flat £9 fee would add, so charging both
// would be pointless double-dipping. Everything publishes immediately.

export interface ClubGearSharedFields {
  title: string;
  description: string;
  sport: string;
  category: string;
  currency: Currency;
  location: string;
  country: string;
  shipsInternationally: boolean;
  deliveryMethods: ('collection' | 'courier' | 'freight')[];
  photos?: string[];
  /** One declaration covers every item in the lot. */
  legalDeclarationAccepted: boolean;
}

export interface ClubGearItemInput {
  title: string;
  condition: string;
  price: number;
  sellableIndividually: boolean;
  seatWidthCm?: number | null;
  seatDepthCm?: number | null;
}

export async function createClubGearListing(
  sellerId: string,
  shared: ClubGearSharedFields,
  items: ClubGearItemInput[],
): Promise<string> {
  const { data: bundle, error: bundleError } = await supabase
    .from('listing_bundles')
    .insert({ seller_id: sellerId, title: shared.title, description: shared.description, status: 'active' })
    .select('id')
    .single();
  if (bundleError) throw bundleError;

  // These two inserts aren't atomic — there's no client-side transaction
  // across them — so a failure here (bad item data, a dropped connection)
  // would otherwise leave the bundle row behind: 'active', zero items,
  // stuck showing in Club Gear browse forever since sellers have no DELETE
  // policy on listing_bundles (only UPDATE). Catch and compensate by
  // cancelling it — the same soft-delete cancelClubGearBundle uses — so a
  // failed create never leaves an orphan lot for the seller to find later.
  const { data: newListings, error: listingsError } = await supabase
    .from('listings')
    .insert(
      items.map((item) => ({
        seller_id: sellerId,
        bundle_id: bundle.id,
        title: item.title,
        sport: shared.sport,
        category: shared.category,
        condition: item.condition,
        price: item.price,
        currency: shared.currency,
        description: shared.description,
        measurements: [],
        location: shared.location,
        country: shared.country,
        ships_internationally: shared.shipsInternationally,
        delivery_methods: shared.deliveryMethods,
        seat_width_cm: item.seatWidthCm ?? null,
        seat_depth_cm: item.seatDepthCm ?? null,
        photos: shared.photos ?? [],
        fee_status: 'exempt',
        sellable_individually: item.sellableIndividually,
        legal_declaration_accepted: shared.legalDeclarationAccepted,
        legal_declaration_version: LEGAL_DECLARATION_VERSION,
      })),
    )
    .select('id');
  if (listingsError) {
    await supabase.from('listing_bundles').update({ status: 'cancelled' }).eq('id', bundle.id);
    throw listingsError;
  }

  // Same immediate-live/no-Stripe-step reasoning as a free single listing.
  if (newListings && newListings.length > 0) checkSavedSearches(newListings.map((l) => l.id));

  return bundle.id;
}

export async function updateClubGearBundleShared(
  bundleId: string,
  fields: { title: string; description: string },
): Promise<void> {
  const { error } = await supabase
    .from('listing_bundles')
    .update({ title: fields.title, description: fields.description })
    .eq('id', bundleId);
  if (error) throw error;
}

// RLS has no seller DELETE policy on listing_bundles (only admin) — this
// is the closest real equivalent: 'cancelled' drops it out of
// fetchActiveBundles' `status = 'active'` filter, without touching the
// member listings or needing DB permissions the schema doesn't grant.
export async function cancelClubGearBundle(bundleId: string): Promise<void> {
  const { error } = await supabase.from('listing_bundles').update({ status: 'cancelled' }).eq('id', bundleId);
  if (error) throw error;
}

// Same allowlist reasoning as updateListing — a single item's own editable
// fields within a lot, never fee_status/sold_at/bundle_id/seller_id. The
// `.is('sold_at', null)` guard is the same stale-edit-form protection.
export async function updateClubGearItem(
  listingId: string,
  fields: {
    title: string;
    price: number;
    condition: string;
    sellableIndividually: boolean;
    seatWidthCm: number | null;
    seatDepthCm: number | null;
  },
): Promise<void> {
  const { error } = await supabase
    .from('listings')
    .update({
      title: fields.title,
      price: fields.price,
      condition: fields.condition,
      sellable_individually: fields.sellableIndividually,
      seat_width_cm: fields.seatWidthCm,
      seat_depth_cm: fields.seatDepthCm,
    })
    .eq('id', listingId)
    .is('sold_at', null);
  if (error) throw error;
}

export async function fetchListingFeeStatus(listingId: string): Promise<string | null> {
  const { data } = await supabase
    .from('listings')
    .select('fee_status')
    .eq('id', listingId)
    .maybeSingle();
  return data?.fee_status ?? null;
}

// --- In-platform payments (Stripe Connect) ---

/** Client secret for Stripe's embedded Connect onboarding/management UI — rendered inline, no redirect to a Stripe-hosted page. */
export async function createConnectAccountSession(): Promise<string> {
  const { data, error } = await supabase.functions.invoke('create-connect-account-session');
  if (error) throw error;
  if (data?.error) throw new Error(data.error);
  return data.clientSecret as string;
}

export async function refreshConnectStatus(): Promise<boolean> {
  const { data, error } = await supabase.functions.invoke('refresh-connect-status');
  if (error) throw error;
  if (data?.error) throw new Error(data.error);
  return !!data.chargesEnabled;
}

export async function createPurchaseCheckout(
  listingId: string,
  deliveryMethod: 'collection' | 'courier' | 'freight',
  successUrl: string,
  cancelUrl: string,
  vatReliefDeclared?: boolean,
): Promise<string> {
  const { data, error } = await supabase.functions.invoke('create-purchase-checkout', {
    body: { listingId, deliveryMethod, successUrl, cancelUrl, vatReliefDeclared: !!vatReliefDeclared },
  });
  if (error) {
    const context = (error as { context?: Response }).context;
    if (context && typeof context.json === 'function') {
      const body = await context.json().catch(() => null);
      if (body?.error) throw new Error(body.error);
    }
    throw error;
  }
  if (data?.error) throw new Error(data.error);
  return data.url as string;
}

const MAX_PHOTO_BYTES = 8 * 1024 * 1024;

// Checked before any photo (listing or avatar) reaches Storage — rejects
// images flagged as containing a minor. Throws with a generic, non-accusatory
// message so callers can surface it exactly like any other upload error.
async function moderatePhoto(file: File): Promise<void> {
  const body = new FormData();
  body.set('file', file);
  const { data, error } = await supabase.functions.invoke('moderate-photo', { body });
  if (error) throw error;
  if (data?.allowed === false) {
    throw new Error("This photo doesn't meet our content guidelines. Please choose a different image.");
  }
}

export async function uploadListingPhoto(userId: string, file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Only image files can be uploaded.');
  }
  if (file.size > MAX_PHOTO_BYTES) {
    throw new Error('Photos must be under 8MB.');
  }
  await moderatePhoto(file);
  const ext = file.name.split('.').pop() ?? 'jpg';
  const path = `${userId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from('listing-photos').upload(path, file, {
    cacheControl: '3600',
    upsert: false,
  });
  if (error) throw error;
  const { data } = supabase.storage.from('listing-photos').getPublicUrl(path);
  return data.publicUrl;
}

export async function deleteListingPhoto(userId: string, url: string): Promise<void> {
  const marker = `/listing-photos/${userId}/`;
  const idx = url.indexOf(marker);
  if (idx === -1) return;
  const path = url.slice(idx + '/listing-photos/'.length);
  await supabase.storage.from('listing-photos').remove([path]);
}

const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

/** Uploads to a fixed per-user path (upsert) and writes profiles.avatar_url — one call does both. */
export async function uploadAvatar(userId: string, file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Only image files can be uploaded.');
  }
  if (file.size > MAX_AVATAR_BYTES) {
    throw new Error('Profile pictures must be under 5MB.');
  }
  await moderatePhoto(file);
  const ext = file.name.split('.').pop() ?? 'jpg';
  const path = `${userId}/avatar.${ext}`;
  const { error: uploadError } = await supabase.storage.from('avatars').upload(path, file, {
    cacheControl: '3600',
    upsert: true,
  });
  if (uploadError) throw uploadError;

  const { data } = supabase.storage.from('avatars').getPublicUrl(path);
  // Cache-bust: the path is fixed per user, so without this the browser (and
  // the API's own image cache) would keep showing the pre-upload picture.
  const avatarUrl = `${data.publicUrl}?v=${Date.now()}`;

  const { error: profileError } = await supabase
    .from('profiles')
    .update({ avatar_url: avatarUrl })
    .eq('id', userId);
  if (profileError) throw profileError;

  return avatarUrl;
}

export async function isSaved(userId: string, listingId: string): Promise<boolean> {
  const { data } = await supabase
    .from('saved_listings')
    .select('listing_id')
    .eq('user_id', userId)
    .eq('listing_id', listingId)
    .maybeSingle();
  return !!data;
}

export async function toggleSaved(userId: string, listingId: string): Promise<boolean> {
  const saved = await isSaved(userId, listingId);
  if (saved) {
    await supabase
      .from('saved_listings')
      .delete()
      .eq('user_id', userId)
      .eq('listing_id', listingId);
    return false;
  }
  await supabase.from('saved_listings').insert({ user_id: userId, listing_id: listingId });
  return true;
}

export async function fetchSavedListings(userId: string): Promise<Listing[]> {
  const { data, error } = await supabase
    .from('saved_listings')
    .select(`listing_id, listings(${LISTING_SELECT})`)
    .eq('user_id', userId);
  if (error) throw error;
  return ((data ?? []) as unknown as { listings: ListingRow }[])
    .filter((row) => row.listings)
    .map((row) => mapListing(row.listings));
}

/** Hides a sold listing from the seller's own "My listings" view — the row itself is untouched. */
export async function fetchArchivedListingIds(userId: string): Promise<Set<string>> {
  const { data, error } = await supabase.from('archived_listings').select('listing_id').eq('user_id', userId);
  if (error) throw error;
  return new Set((data ?? []).map((row) => row.listing_id as string));
}

export async function archiveListing(userId: string, listingId: string): Promise<void> {
  const { error } = await supabase.from('archived_listings').insert({ user_id: userId, listing_id: listingId });
  if (error) throw error;
}

export async function unarchiveListing(userId: string, listingId: string): Promise<void> {
  const { error } = await supabase
    .from('archived_listings')
    .delete()
    .eq('user_id', userId)
    .eq('listing_id', listingId);
  if (error) throw error;
}

/** Hides a completed order from the buyer's or seller's own order history — the row itself is untouched. */
export async function fetchArchivedOrderIds(userId: string): Promise<Set<string>> {
  const { data, error } = await supabase.from('archived_orders').select('order_id').eq('user_id', userId);
  if (error) throw error;
  return new Set((data ?? []).map((row) => row.order_id as string));
}

export async function archiveOrder(userId: string, orderId: string): Promise<void> {
  const { error } = await supabase.from('archived_orders').insert({ user_id: userId, order_id: orderId });
  if (error) throw error;
}

export async function unarchiveOrder(userId: string, orderId: string): Promise<void> {
  const { error } = await supabase.from('archived_orders').delete().eq('user_id', userId).eq('order_id', orderId);
  if (error) throw error;
}

/** Hides a finished (declined/withdrawn) offer from the user's own Offers tab — the offer row itself is untouched. */
export async function fetchArchivedOfferIds(userId: string): Promise<Set<string>> {
  const { data, error } = await supabase.from('archived_offers').select('offer_id').eq('user_id', userId);
  if (error) throw error;
  return new Set((data ?? []).map((row) => row.offer_id as string));
}

export async function archiveOffer(userId: string, offerId: string): Promise<void> {
  const { error } = await supabase.from('archived_offers').insert({ user_id: userId, offer_id: offerId });
  if (error) throw error;
}

export async function unarchiveOffer(userId: string, offerId: string): Promise<void> {
  const { error } = await supabase.from('archived_offers').delete().eq('user_id', userId).eq('offer_id', offerId);
  if (error) throw error;
}

export interface SavedSearch {
  id: string;
  sport: Sport | null;
  condition: Condition | null;
  country: string | null;
  minPrice: number | null;
  maxPrice: number | null;
  freeOnly: boolean;
  createdAt: string;
}

interface SavedSearchRow {
  id: string;
  sport: string | null;
  condition: string | null;
  country: string | null;
  min_price: number | null;
  max_price: number | null;
  free_only: boolean;
  created_at: string;
}

export async function createSavedSearch(
  userId: string,
  filters: {
    sport?: Sport | null;
    condition?: Condition | null;
    country?: string | null;
    minPrice?: number | null;
    maxPrice?: number | null;
    freeOnly?: boolean;
  },
): Promise<void> {
  const { error } = await supabase.from('saved_searches').insert({
    user_id: userId,
    sport: filters.sport ?? null,
    condition: filters.condition ?? null,
    country: filters.country ?? null,
    min_price: filters.minPrice ?? null,
    max_price: filters.maxPrice ?? null,
    free_only: filters.freeOnly ?? false,
  });
  if (error) throw error;
}

export async function fetchSavedSearches(userId: string): Promise<SavedSearch[]> {
  const { data, error } = await supabase
    .from('saved_searches')
    .select('id, sport, condition, country, min_price, max_price, free_only, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return ((data ?? []) as SavedSearchRow[]).map((row) => ({
    id: row.id,
    sport: row.sport as Sport | null,
    condition: row.condition as Condition | null,
    country: row.country,
    minPrice: row.min_price,
    maxPrice: row.max_price,
    freeOnly: row.free_only,
    createdAt: row.created_at,
  }));
}

export async function deleteSavedSearch(id: string): Promise<void> {
  const { error } = await supabase.from('saved_searches').delete().eq('id', id);
  if (error) throw error;
}

export async function sendMessage(listingId: string, recipientId: string, body: string) {
  const { data, error } = await supabase.functions.invoke('send-message', {
    body: { listingId, recipientId, body },
  });
  if (error) throw error;
  if (data?.error) throw new Error(data.error);
}

export async function hasMessaged(listingId: string, senderId: string): Promise<boolean> {
  const { data } = await supabase
    .from('messages')
    .select('id')
    .eq('listing_id', listingId)
    .eq('sender_id', senderId)
    .limit(1)
    .maybeSingle();
  return !!data;
}

export interface MessageThread {
  listingId: string;
  listingTitle: string;
  listingPrice: number | null;
  listingCurrency: Currency;
  otherPartyId: string;
  otherPartyName: string;
  lastMessage: string;
  lastMessageAt: string;
  lastMessageFromMe: boolean;
  hasUnread: boolean;
  photos: string[] | null;
  sport: Sport | null;
  location: string | null;
  country: string | null;
}

interface ThreadRow {
  listing_id: string;
  sender_id: string;
  recipient_id: string;
  body: string;
  sent_at: string;
  read_at: string | null;
  listings: {
    title: string;
    price: number | null;
    currency: string;
    photos: string[] | null;
    sport: string;
    location: string;
    country: string;
  } | null;
  sender: { id: string; name: string } | null;
  recipient: { id: string; name: string } | null;
}

// One row per message, collapsed here into one row per (listing, other
// party) — the most recent message stands in as the thread's preview, same
// pattern as a normal inbox. A thread counts as unread if any message this
// user received in it hasn't been marked read yet, regardless of whether
// that message happens to be the latest one.
export async function fetchMessageThreads(userId: string): Promise<MessageThread[]> {
  const { data, error } = await supabase
    .from('messages')
    .select(
      'listing_id, sender_id, recipient_id, body, sent_at, read_at, listings(title, price, currency, photos, sport, location, country), sender:profiles!messages_sender_id_fkey(id, name), recipient:profiles!messages_recipient_id_fkey(id, name)',
    )
    .or(`sender_id.eq.${userId},recipient_id.eq.${userId}`)
    .order('sent_at', { ascending: false });
  if (error) throw error;

  const threads = new Map<string, MessageThread>();
  for (const row of (data ?? []) as unknown as ThreadRow[]) {
    if (!row.listings) continue;
    const fromMe = row.sender_id === userId;
    const otherParty = fromMe ? row.recipient : row.sender;
    if (!otherParty) continue;
    const key = `${row.listing_id}:${otherParty.id}`;
    const unread = !fromMe && row.read_at === null;
    const existing = threads.get(key);
    if (existing) {
      // Rows arrive newest-first, so the first one seen per key already has
      // the latest preview — just fold in whether any later-seen (i.e.
      // older) row in this thread is still unread.
      if (unread) existing.hasUnread = true;
      continue;
    }
    threads.set(key, {
      listingId: row.listing_id,
      listingTitle: row.listings.title,
      listingPrice: row.listings.price,
      listingCurrency: row.listings.currency as Currency,
      otherPartyId: otherParty.id,
      otherPartyName: otherParty.name,
      lastMessage: row.body,
      lastMessageAt: row.sent_at,
      lastMessageFromMe: fromMe,
      hasUnread: unread,
      photos: row.listings.photos ?? null,
      sport: (row.listings.sport as Sport | undefined) ?? null,
      location: row.listings.location ?? null,
      country: row.listings.country ?? null,
    });
  }
  return Array.from(threads.values());
}

/**
 * Threads have no row of their own to key an archive table on — this maps
 * `${listingId}:${otherPartyId}` to the archive's created_at. A thread
 * counts as archived only while its latest message predates this
 * timestamp, so a new reply after archiving un-hides it again rather than
 * burying it for good.
 */
export async function fetchArchivedThreadMap(userId: string): Promise<Map<string, string>> {
  const { data, error } = await supabase
    .from('archived_message_threads')
    .select('listing_id, other_party_id, created_at')
    .eq('user_id', userId);
  if (error) throw error;
  return new Map((data ?? []).map((row) => [`${row.listing_id}:${row.other_party_id}`, row.created_at as string]));
}

export async function archiveMessageThread(
  userId: string,
  listingId: string,
  otherPartyId: string,
): Promise<void> {
  const { error } = await supabase
    .from('archived_message_threads')
    .upsert(
      { user_id: userId, listing_id: listingId, other_party_id: otherPartyId, created_at: new Date().toISOString() },
      { onConflict: 'user_id,listing_id,other_party_id' },
    );
  if (error) throw error;
}

export async function unarchiveMessageThread(
  userId: string,
  listingId: string,
  otherPartyId: string,
): Promise<void> {
  const { error } = await supabase
    .from('archived_message_threads')
    .delete()
    .eq('user_id', userId)
    .eq('listing_id', listingId)
    .eq('other_party_id', otherPartyId);
  if (error) throw error;
}

/** Marks every message this user received in one thread as read. */
export async function markThreadRead(
  userId: string,
  listingId: string,
  otherPartyId: string,
): Promise<void> {
  const { error } = await supabase
    .from('messages')
    .update({ read_at: new Date().toISOString() })
    .eq('listing_id', listingId)
    .eq('recipient_id', userId)
    .eq('sender_id', otherPartyId)
    .is('read_at', null);
  if (error) throw error;
}

export interface ThreadMessage {
  id: string;
  senderId: string;
  body: string;
  sentAt: string;
}

export async function fetchThreadMessages(
  userId: string,
  listingId: string,
  otherPartyId: string,
): Promise<ThreadMessage[]> {
  const { data, error } = await supabase
    .from('messages')
    .select('id, sender_id, body, sent_at')
    .eq('listing_id', listingId)
    .or(
      `and(sender_id.eq.${userId},recipient_id.eq.${otherPartyId}),and(sender_id.eq.${otherPartyId},recipient_id.eq.${userId})`,
    )
    .order('sent_at', { ascending: true });
  if (error) throw error;
  return ((data ?? []) as { id: string; sender_id: string; body: string; sent_at: string }[]).map(
    (row) => ({ id: row.id, senderId: row.sender_id, body: row.body, sentAt: row.sent_at }),
  );
}

export async function fetchProfile(id: string) {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  return data;
}

interface FitProfileRow {
  primary_sport: string | null;
  disability_notes: string | null;
  classification: string | null;
  height_cm: number | null;
  weight_kg: number | null;
  seat_width_cm: number | null;
  seat_depth_cm: number | null;
  inseam_cm: number | null;
  notes: string | null;
}

function mapFitProfile(row: FitProfileRow | null): FitProfile {
  return {
    primarySport: (row?.primary_sport as FitProfile['primarySport']) ?? null,
    disabilityNotes: row?.disability_notes ?? '',
    classification: row?.classification ?? '',
    heightCm: row?.height_cm ?? null,
    weightKg: row?.weight_kg ?? null,
    seatWidthCm: row?.seat_width_cm ?? null,
    seatDepthCm: row?.seat_depth_cm ?? null,
    inseamCm: row?.inseam_cm ?? null,
    notes: row?.notes ?? '',
  };
}

export async function fetchFitProfile(userId: string): Promise<FitProfile> {
  const { data, error } = await supabase
    .from('fit_profiles')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return mapFitProfile(data as FitProfileRow | null);
}

export async function saveFitProfile(userId: string, profile: FitProfile): Promise<void> {
  const { error } = await supabase.from('fit_profiles').upsert({
    user_id: userId,
    primary_sport: profile.primarySport,
    disability_notes: profile.disabilityNotes || null,
    classification: profile.classification || null,
    height_cm: profile.heightCm,
    weight_kg: profile.weightKg,
    seat_width_cm: profile.seatWidthCm,
    seat_depth_cm: profile.seatDepthCm,
    inseam_cm: profile.inseamCm,
    notes: profile.notes || null,
  });
  if (error) throw error;
}

// --- Listing reports ---

export async function fileListingReport(
  listingId: string,
  listingTitle: string,
  reporterId: string,
  reason: string,
  details: string,
): Promise<void> {
  const { error } = await supabase.from('listing_reports').insert({
    listing_id: listingId,
    listing_title_snapshot: listingTitle,
    reporter_id: reporterId,
    reason,
    details: details.trim() || null,
  });
  if (error) throw error;
}

// --- Reviews ---

export interface Review {
  id: string;
  rating: number;
  comment: string | null;
  createdAt: string;
  reviewerName: string;
}

interface ReviewRow {
  id: string;
  rating: number;
  comment: string | null;
  created_at: string;
  reviewer: { name: string } | null;
}

// Explicit FK name needed: reviews has two FKs to profiles (reviewer and
// reviewee), same ambiguity issue as the listings->profiles join.
const REVIEW_SELECT = 'id, rating, comment, created_at, reviewer:profiles!reviews_reviewer_id_fkey(name)';

export async function fetchReviewsForSeller(sellerId: string): Promise<Review[]> {
  const { data, error } = await supabase
    .from('reviews')
    .select(REVIEW_SELECT)
    .eq('reviewee_id', sellerId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data as unknown as ReviewRow[]).map((row) => ({
    id: row.id,
    rating: row.rating,
    comment: row.comment,
    createdAt: row.created_at,
    reviewerName: row.reviewer?.name ?? 'Relay member',
  }));
}

export interface CompletedOrder {
  id: string;
  listingId: string;
  sellerId: string;
  alreadyReviewed: boolean;
}

/** Most recent paid order for this buyer on this listing, with whether they've already reviewed it. */
export async function fetchCompletedOrder(listingId: string, buyerId: string): Promise<CompletedOrder | null> {
  const { data: order, error } = await supabase
    .from('orders')
    .select('id, listing_id, seller_id')
    .eq('listing_id', listingId)
    .eq('buyer_id', buyerId)
    .eq('status', 'paid')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  if (!order) return null;

  const { data: review } = await supabase
    .from('reviews')
    .select('id')
    .eq('order_id', order.id)
    .maybeSingle();

  return {
    id: order.id,
    listingId: order.listing_id,
    sellerId: order.seller_id,
    alreadyReviewed: !!review,
  };
}

export async function createReview(
  orderId: string,
  listingId: string,
  reviewerId: string,
  revieweeId: string,
  rating: number,
  comment: string,
): Promise<void> {
  const { error } = await supabase.from('reviews').insert({
    order_id: orderId,
    listing_id: listingId,
    reviewer_id: reviewerId,
    reviewee_id: revieweeId,
    rating,
    comment: comment.trim() || null,
  });
  if (error) throw error;
}

// --- Admin moderation ---
// Gated by RLS (profiles.is_admin) — these calls simply fail for a
// non-admin, they don't rely on the client to self-police who can see them.

export interface AdminReport {
  id: string;
  reason: string;
  details: string | null;
  status: 'open' | 'resolved';
  createdAt: string;
  reporterName: string;
  listingId: string | null;
  listingTitle: string;
}

interface AdminReportRow {
  id: string;
  reason: string;
  details: string | null;
  status: 'open' | 'resolved';
  created_at: string;
  listing_id: string | null;
  listing_title_snapshot: string | null;
  reporter: { name: string } | null;
  listing: { title: string } | null;
}

const ADMIN_REPORT_SELECT =
  'id, reason, details, status, created_at, listing_id, listing_title_snapshot, reporter:profiles!listing_reports_reporter_id_fkey(name), listing:listings(title)';

export async function fetchAllReports(): Promise<AdminReport[]> {
  const { data, error } = await supabase
    .from('listing_reports')
    .select(ADMIN_REPORT_SELECT)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data as unknown as AdminReportRow[]).map((row) => ({
    id: row.id,
    reason: row.reason,
    details: row.details,
    status: row.status,
    createdAt: row.created_at,
    reporterName: row.reporter?.name ?? 'Relay member',
    listingId: row.listing_id,
    listingTitle: row.listing?.title ?? row.listing_title_snapshot ?? 'Listing removed',
  }));
}

export async function updateReportStatus(reportId: string, status: 'open' | 'resolved'): Promise<void> {
  const { error } = await supabase.from('listing_reports').update({ status }).eq('id', reportId);
  if (error) throw error;
}

/** Admin-only removal — distinct from deletePendingListing, which only ever lets a seller delete their own still-pending listing. */
export async function adminDeleteListing(listingId: string): Promise<void> {
  const { error } = await supabase.from('listings').delete().eq('id', listingId);
  if (error) throw error;
}

export interface AdminUser {
  id: string;
  email: string;
  name: string;
  club: string | null;
  verified: boolean;
  isAdmin: boolean;
  rating: number;
  salesCount: number;
  payoutsEnabled: boolean;
  createdAt: string;
  bannedUntil: string | null;
}

export async function fetchAllUsers(): Promise<AdminUser[]> {
  const { data, error } = await supabase.functions.invoke('admin-list-users');
  if (error) throw error;
  if (data?.error) throw new Error(data.error);
  return data.users as AdminUser[];
}

export type AdminUserAction = 'verify' | 'unverify' | 'ban' | 'unban' | 'grantAdmin' | 'revokeAdmin';

export async function updateUserAdminAction(userId: string, action: AdminUserAction): Promise<void> {
  const { data, error } = await supabase.functions.invoke('admin-update-user', {
    body: { userId, action },
  });
  if (error) throw error;
  if (data?.error) throw new Error(data.error);
}

// --- Admin order / dispute visibility ---

export interface AdminOrder {
  id: string;
  amount: number;
  currency: Currency;
  platformFeeAmount: number;
  buyerFeeAmount: number;
  status: 'pending' | 'paid' | 'cancelled' | 'refunded';
  transferStatus: 'pending' | 'released' | 'refunded';
  shippedAt: string | null;
  createdAt: string;
  stripeCheckoutSessionId: string | null;
  stripePaymentIntentId: string | null;
  disputedAt: string | null;
  disputeStatus: string | null;
  refundRequestId: string | null;
  refundStatus: 'pending' | 'declined' | 'refunded' | 'failed' | 'escalated' | 'dismissed' | null;
  refundFailureReason: string | null;
  listingId: string | null;
  listingTitle: string;
  bundleId: string | null;
  buyerName: string;
  sellerName: string;
}

interface AdminOrderRow {
  id: string;
  amount: number;
  currency: string;
  platform_fee_amount: number;
  buyer_fee_amount: number;
  status: 'pending' | 'paid' | 'cancelled' | 'refunded';
  transfer_status: 'pending' | 'released' | 'refunded';
  created_at: string;
  stripe_checkout_session_id: string | null;
  stripe_payment_intent_id: string | null;
  disputed_at: string | null;
  dispute_status: string | null;
  bundle_listing_ids: string[] | null;
  listing: { id: string; title: string } | null;
  bundle: { id: string; title: string } | null;
  buyer: { name: string } | null;
  seller: { name: string } | null;
  refund: { id: string; status: string; failure_reason: string | null } | null;
  delivery: { shipped_at: string | null } | null;
}

// Explicit FK names needed on both profiles joins — orders has two separate
// FKs to profiles (buyer_id, seller_id), same ambiguity as elsewhere in
// this file.
const ADMIN_ORDER_SELECT =
  'id, amount, currency, platform_fee_amount, buyer_fee_amount, status, transfer_status, created_at, stripe_checkout_session_id, stripe_payment_intent_id, disputed_at, dispute_status, bundle_listing_ids, listing:listings(id, title), bundle:listing_bundles(id, title), buyer:profiles!orders_buyer_id_fkey(name), seller:profiles!orders_seller_id_fkey(name), refund:refund_requests(id, status, failure_reason), delivery:order_deliveries(shipped_at)';

export async function fetchAllOrders(): Promise<AdminOrder[]> {
  const { data, error } = await supabase
    .from('orders')
    .select(ADMIN_ORDER_SELECT)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data as unknown as AdminOrderRow[]).map((row) => ({
    id: row.id,
    amount: row.amount,
    currency: row.currency as Currency,
    platformFeeAmount: row.platform_fee_amount,
    buyerFeeAmount: Number(row.buyer_fee_amount ?? 0),
    status: row.status,
    transferStatus: row.transfer_status,
    shippedAt: row.delivery?.shipped_at ?? null,
    createdAt: row.created_at,
    stripeCheckoutSessionId: row.stripe_checkout_session_id,
    stripePaymentIntentId: row.stripe_payment_intent_id,
    disputedAt: row.disputed_at,
    disputeStatus: row.dispute_status,
    refundRequestId: row.refund?.id ?? null,
    refundStatus: (row.refund?.status as AdminOrder['refundStatus']) ?? null,
    refundFailureReason: row.refund?.failure_reason ?? null,
    listingId: row.listing?.id ?? null,
    listingTitle: row.bundle
      ? `Club gear lot: ${row.bundle.title} (${row.bundle_listing_ids?.length ?? 0} items)`
      : (row.listing?.title ?? 'Listing removed'),
    bundleId: row.bundle?.id ?? null,
    buyerName: row.buyer?.name ?? 'Relay member',
    sellerName: row.seller?.name ?? 'Relay member',
  }));
}

// --- Admin audit log ---
// Read-only from the client by design — see the migration comment for why
// there's deliberately no INSERT policy: rows are only ever written by
// SECURITY DEFINER triggers or the admin-update-user edge function, both of
// which bypass RLS, so an admin can't fabricate or erase their own entries.

export interface AdminAuditLogEntry {
  id: string;
  adminName: string;
  action: string;
  targetType: string;
  targetId: string | null;
  details: Record<string, unknown> | null;
  createdAt: string;
}

interface AdminAuditLogRow {
  id: string;
  action: string;
  target_type: string;
  target_id: string | null;
  details: Record<string, unknown> | null;
  created_at: string;
  admin: { name: string } | null;
}

const AUDIT_LOG_SELECT =
  'id, action, target_type, target_id, details, created_at, admin:profiles!admin_audit_log_admin_id_fkey(name)';

export async function fetchAuditLog(): Promise<AdminAuditLogEntry[]> {
  const { data, error } = await supabase
    .from('admin_audit_log')
    .select(AUDIT_LOG_SELECT)
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) throw error;
  return (data as unknown as AdminAuditLogRow[]).map((row) => ({
    id: row.id,
    adminName: row.admin?.name ?? 'Former admin',
    action: row.action,
    targetType: row.target_type,
    targetId: row.target_id,
    details: row.details,
    createdAt: row.created_at,
  }));
}

// --- Club gear bundles (club fleet liquidations) ---
// A bundle groups several of a seller's own listings into one sellable lot,
// bought in a single checkout. See supabase/migrations/20260906100000_fleet_bundles.sql
// (the table/migration predates the "club gear" rename and keeps its original name).

interface BundleRow {
  id: string;
  title: string;
  description: string;
  status: 'active' | 'sold' | 'cancelled';
  created_at: string;
  seller_id: string;
  profiles: {
    id: string;
    name: string;
    club: string | null;
    verified: boolean;
    rating: number;
    sales_count: number;
    created_at: string;
    stripe_connect_charges_enabled: boolean;
    avatar_url: string | null;
  } | null;
  listings: ListingRow[];
}

const BUNDLE_SELECT =
  'id, title, description, status, created_at, seller_id, profiles:profiles!listing_bundles_seller_id_fkey(id, name, club, verified, rating, sales_count, created_at, stripe_connect_charges_enabled, avatar_url), listings(*)';

function mapBundle(row: BundleRow): ClubGearBundle {
  const sellerProfile = row.profiles;
  const seller: Seller = {
    id: sellerProfile?.id ?? row.seller_id,
    name: sellerProfile?.name ?? 'Relay member',
    verified: sellerProfile?.verified ?? false,
    club: sellerProfile?.club ?? undefined,
    rating: sellerProfile?.rating ?? 5,
    salesCount: sellerProfile?.sales_count ?? 0,
    memberSince: sellerProfile?.created_at ? sellerProfile.created_at.slice(0, 4) : '2026',
    payoutsEnabled: sellerProfile?.stripe_connect_charges_enabled ?? false,
    avatarUrl: sellerProfile?.avatar_url ?? null,
  };
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    status: row.status,
    createdAt: row.created_at,
    seller,
    // Every listing in a bundle belongs to the bundle's own seller, so the
    // nested `listings(*)` select (member columns only, no per-row profile
    // join needed) is paired back up with the seller profile fetched above.
    listings: (row.listings ?? []).map((l) => mapListing({ ...l, profiles: sellerProfile })),
  };
}

export async function fetchActiveBundles(): Promise<ClubGearBundle[]> {
  const { data, error } = await supabase
    .from('listing_bundles')
    .select(BUNDLE_SELECT)
    .eq('status', 'active')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data as unknown as BundleRow[]).map(mapBundle);
}

export async function fetchBundle(id: string): Promise<ClubGearBundle | null> {
  const { data, error } = await supabase
    .from('listing_bundles')
    .select(BUNDLE_SELECT)
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  return data ? mapBundle(data as unknown as BundleRow) : null;
}

export async function fetchBundlesBySeller(sellerId: string): Promise<ClubGearBundle[]> {
  const { data, error } = await supabase
    .from('listing_bundles')
    .select(BUNDLE_SELECT)
    .eq('seller_id', sellerId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data as unknown as BundleRow[]).map(mapBundle);
}

export async function createClubGearBundle(
  sellerId: string,
  title: string,
  description: string,
  listingIds: string[],
): Promise<string> {
  const { data: bundle, error: bundleError } = await supabase
    .from('listing_bundles')
    .insert({ seller_id: sellerId, title, description })
    .select('id')
    .single();
  if (bundleError) throw bundleError;

  // Extra `eq('seller_id', ...)` guard so this can never attach someone
  // else's listing to your bundle even if a listingId were spoofed —
  // belt-and-braces alongside the RLS policy that already enforces it.
  const { error: updateError } = await supabase
    .from('listings')
    .update({ bundle_id: bundle.id })
    .in('id', listingIds)
    .eq('seller_id', sellerId);
  if (updateError) throw updateError;

  return bundle.id;
}

// --- Custom order invoices ---
// A seller-initiated invoice: pick some of your own unsold listings, name a
// negotiated total, send it to a buyer you've already been talking to. Kept
// deliberately separate from the instant single-listing purchase flow above
// — see supabase/migrations/20260907090000_custom_order_invoices.sql and
// the create-custom-order / pay-custom-order / cancel-custom-order edge
// functions for why (negotiate first, pay at the end, not the other way
// round).

export interface BuyerLookup {
  id: string;
  name: string;
}

export async function findBuyerByEmail(email: string): Promise<BuyerLookup> {
  const { data, error } = await supabase.functions.invoke('find-buyer-by-email', {
    body: { email },
  });
  if (error) throw error;
  if (data?.error) throw new Error(data.error);
  return data as BuyerLookup;
}

export async function createCustomOrder(
  buyerId: string,
  listingIds: string[],
  amount: number,
  currency: Currency,
  bundleId?: string,
): Promise<string> {
  const { data, error } = await supabase.functions.invoke('create-custom-order', {
    body: { buyerId, listingIds, amount, currency, bundleId },
  });
  if (error) throw error;
  if (data?.error) throw new Error(data.error);
  return data.id as string;
}

/** The listing(s) an order covers, for a quote PDF — one for Buy now/offers, several for a club gear invoice. */
export async function fetchOrderListings(orderId: string): Promise<Listing[]> {
  const { data: order, error } = await supabase
    .from('orders')
    .select('listing_id, bundle_listing_ids')
    .eq('id', orderId)
    .single();
  if (error) throw error;
  const ids: string[] = order.listing_id ? [order.listing_id] : (order.bundle_listing_ids ?? []);
  const listings = await Promise.all(ids.map((id) => fetchListing(id)));
  return listings.filter((l): l is Listing => l !== null);
}

export async function payCustomOrder(
  orderId: string,
  deliveryMethod: 'collection' | 'courier' | 'freight',
  successUrl: string,
  cancelUrl: string,
): Promise<string> {
  const { data, error } = await supabase.functions.invoke('pay-custom-order', {
    body: { orderId, deliveryMethod, successUrl, cancelUrl },
  });
  if (error) {
    const context = (error as { context?: Response }).context;
    if (context && typeof context.json === 'function') {
      const body = await context.json().catch(() => null);
      if (body?.error) throw new Error(body.error);
    }
    throw error;
  }
  if (data?.error) throw new Error(data.error);
  return data.url as string;
}

const ALL_DELIVERY_METHODS: ('collection' | 'courier' | 'freight')[] = ['collection', 'courier', 'freight'];

// A pay-custom-order order (accepted offer or seller-sent invoice) can cover
// more than one listing (club gear). The buyer's delivery choice has to be
// something every listing on the order actually supports — the
// intersection, not any single listing's own methods. Returns [] if the
// listings genuinely share nothing in common.
export async function fetchOrderDeliveryOptions(
  orderId: string,
): Promise<('collection' | 'courier' | 'freight')[]> {
  const { data: order, error: orderError } = await supabase
    .from('orders')
    .select('listing_id, bundle_listing_ids')
    .eq('id', orderId)
    .single();
  if (orderError || !order) throw orderError ?? new Error('Order not found');

  const listingIds: string[] = order.listing_id ? [order.listing_id] : (order.bundle_listing_ids ?? []);
  if (listingIds.length === 0) return ALL_DELIVERY_METHODS;

  const { data: listings, error: listingsError } = await supabase
    .from('listings')
    .select('delivery_methods')
    .in('id', listingIds);
  if (listingsError) throw listingsError;

  return (listings ?? []).reduce<('collection' | 'courier' | 'freight')[]>((acc, l) => {
    const methods = l.delivery_methods?.length ? l.delivery_methods : ['courier'];
    return acc.filter((m) => methods.includes(m));
  }, ALL_DELIVERY_METHODS);
}

export async function cancelCustomOrder(orderId: string): Promise<void> {
  const { data, error } = await supabase.functions.invoke('cancel-custom-order', {
    body: { orderId },
  });
  if (error) throw error;
  if (data?.error) throw new Error(data.error);
}

export interface MyOrder {
  id: string;
  role: 'buyer' | 'seller';
  amount: number;
  currency: Currency;
  platformFeeAmount: number;
  /** What the buyer paid on top of `amount` — zero for orders placed before the service fee existed. */
  buyerFeeAmount: number;
  status: 'pending' | 'paid' | 'cancelled' | 'refunded';
  createdAt: string;
  hasStripeSession: boolean;
  itemCount: number;
  /** Created by accepting an offer or sending an invoice (so a pending one is a real payment due) — not a direct Buy now, whose pending orders are just abandoned checkouts. */
  fromOfferOrInvoice: boolean;
  title: string;
  listingId: string | null;
  bundleId: string | null;
  counterpartyId: string;
  counterpartyName: string;
  photos: string[] | null;
  sport: Sport | null;
  location: string | null;
  country: string | null;
  deliveryMethod: 'collection' | 'courier' | 'freight' | null;
  quoteRequestedAt: string | null;
  trackingReference: string | null;
  trackingUrl: string | null;
  deliveryNotes: string | null;
  evidencePaths: string[];
  shippedAt: string | null;
  receivedConfirmedAt: string | null;
  transferStatus: 'pending' | 'released' | 'refunded';
  transferReleasedAt: string | null;
  trackingStatus: 'pending' | 'in_transit' | 'delivered' | null;
  deliveredAt: string | null;
  handoverTokenExpiresAt: string | null;
  shippingAddress: {
    line1: string | null;
    line2: string | null;
    city: string | null;
    state: string | null;
    postal_code: string | null;
    country: string | null;
  } | null;
  shippingRecipientName: string | null;
  alreadyReviewed: boolean;
  refundRequestId: string | null;
  refundStatus: 'pending' | 'declined' | 'refunded' | 'failed' | 'escalated' | 'dismissed' | null;
  refundReason: string | null;
  refundDetails: string | null;
  refundSellerResponse: string | null;
  refundAdminNote: string | null;
  refundRequestedAt: string | null;
  refundUpdatedAt: string | null;
  returnRequested: boolean;
  returnShippedAt: string | null;
  returnReceivedAt: string | null;
  returnAddress: ReturnAddress | null;
  returnRecipientName: string | null;
}

interface MyOrderRow {
  id: string;
  buyer_id: string;
  seller_id: string;
  amount: number;
  currency: string;
  platform_fee_amount: number;
  buyer_fee_amount: number;
  status: 'pending' | 'paid' | 'cancelled' | 'refunded';
  transfer_status: 'pending' | 'released' | 'refunded';
  transfer_released_at: string | null;
  created_at: string;
  stripe_checkout_session_id: string | null;
  bundle_listing_ids: string[] | null;
  listing: {
    id: string;
    title: string;
    photos: string[] | null;
    sport: string;
    location: string;
    country: string;
  } | null;
  bundle: {
    id: string;
    title: string;
    listings: { photos: string[] | null; sport: string; location: string; country: string }[];
  } | null;
  buyer: { name: string } | null;
  seller: { name: string } | null;
  delivery: {
    method: 'collection' | 'courier' | 'freight' | null;
    quote_requested_at: string | null;
    tracking_reference: string | null;
    tracking_url: string | null;
    notes: string | null;
    evidence_paths: string[] | null;
    shipped_at: string | null;
    received_confirmed_at: string | null;
    tracking_status: 'pending' | 'in_transit' | 'delivered' | null;
    delivered_at: string | null;
    handover_token_expires_at: string | null;
    shipping_address: {
      line1: string | null;
      line2: string | null;
      city: string | null;
      state: string | null;
      postal_code: string | null;
      country: string | null;
    } | null;
    shipping_recipient_name: string | null;
  } | null;
  review: { id: string } | null;
  refund: {
    id: string;
    status: string;
    reason: string;
    details: string | null;
    seller_response: string | null;
    admin_note: string | null;
    created_at: string;
    updated_at: string;
  } | null;
  return: {
    shipped_at: string | null;
    received_at: string | null;
    return_address: ReturnAddress;
    return_recipient_name: string;
  } | null;
}

const ORDER_SELECT =
  'id, buyer_id, seller_id, amount, currency, platform_fee_amount, buyer_fee_amount, status, transfer_status, transfer_released_at, created_at, stripe_checkout_session_id, bundle_listing_ids, listing:listings(id, title, photos, sport, location, country), bundle:listing_bundles(id, title, listings(photos, sport, location, country)), buyer:profiles!orders_buyer_id_fkey(name), seller:profiles!orders_seller_id_fkey(name), delivery:order_deliveries(method, quote_requested_at, tracking_reference, tracking_url, notes, evidence_paths, shipped_at, received_confirmed_at, tracking_status, delivered_at, handover_token_expires_at, shipping_address, shipping_recipient_name), review:reviews(id), refund:refund_requests(id, status, reason, details, seller_response, admin_note, created_at, updated_at), return:order_returns(shipped_at, received_at, return_address, return_recipient_name)';

/**
 * Every order this user is either side of, most recent first — both direct
 * single-listing purchases (Buy now) and custom/bundle invoices (accepted
 * offers, seller-sent invoices, club-gear-lot sales) share the same `orders`
 * table, so this is the one place to look for "what have I bought/sold".
 */
export async function fetchMyOrders(userId: string): Promise<MyOrder[]> {
  const { data, error } = await supabase
    .from('orders')
    .select(ORDER_SELECT)
    .or(`buyer_id.eq.${userId},seller_id.eq.${userId}`)
    .order('created_at', { ascending: false });
  if (error) throw error;
  const rows = data as unknown as MyOrderRow[];

  // A single-item accepted offer (the most common order type after a plain
  // Buy now) has exactly one id in bundle_listing_ids and no bundle row —
  // bundle_listing_ids is a plain uuid[], not a foreign key, so Postgrest
  // can't embed it in the select above. Fetch those listings in one extra
  // batch query instead of falling back to a generic icon for them.
  const singleFallbackIds = [
    ...new Set(
      rows
        .filter((r) => !r.bundle && r.bundle_listing_ids?.length === 1)
        .map((r) => r.bundle_listing_ids![0]),
    ),
  ];
  const fallbackListings = new Map<
    string,
    { id: string; title: string; photos: string[] | null; sport: string; location: string; country: string }
  >();
  if (singleFallbackIds.length > 0) {
    const { data: extraListings } = await supabase
      .from('listings')
      .select('id, title, photos, sport, location, country')
      .in('id', singleFallbackIds);
    for (const l of extraListings ?? []) fallbackListings.set(l.id, l);
  }

  return rows.map((row) => {
    const isMulti = !!row.bundle_listing_ids && row.bundle_listing_ids.length > 0;
    const n = row.bundle_listing_ids?.length ?? 0;
    const singleFallback =
      isMulti && n === 1 ? (fallbackListings.get(row.bundle_listing_ids![0]) ?? null) : null;
    const representative = isMulti ? (row.bundle?.listings?.[0] ?? singleFallback) : row.listing;
    const title = isMulti
      ? (row.bundle?.title ?? singleFallback?.title ?? `${n} item${n === 1 ? '' : 's'}`)
      : (row.listing?.title ?? 'Listing');
    return {
      id: row.id,
      role: row.buyer_id === userId ? ('buyer' as const) : ('seller' as const),
      amount: row.amount,
      currency: row.currency as Currency,
      platformFeeAmount: row.platform_fee_amount,
      buyerFeeAmount: Number(row.buyer_fee_amount ?? 0),
      status: row.status,
      transferStatus: row.transfer_status,
      transferReleasedAt: row.transfer_released_at ?? null,
      createdAt: row.created_at,
      hasStripeSession: !!row.stripe_checkout_session_id,
      itemCount: isMulti ? row.bundle_listing_ids!.length : 1,
      fromOfferOrInvoice: isMulti,
      title,
      listingId: row.listing?.id ?? singleFallback?.id ?? null,
      bundleId: row.bundle?.id ?? null,
      counterpartyId: row.buyer_id === userId ? row.seller_id : row.buyer_id,
      counterpartyName: (row.buyer_id === userId ? row.seller?.name : row.buyer?.name) ?? 'Relay member',
      photos: representative?.photos ?? null,
      sport: (representative?.sport as Sport | undefined) ?? null,
      location: representative?.location ?? null,
      country: representative?.country ?? null,
      deliveryMethod: row.delivery?.method ?? null,
      quoteRequestedAt: row.delivery?.quote_requested_at ?? null,
      trackingReference: row.delivery?.tracking_reference ?? null,
      trackingUrl: row.delivery?.tracking_url ?? null,
      deliveryNotes: row.delivery?.notes ?? null,
      evidencePaths: row.delivery?.evidence_paths ?? [],
      shippedAt: row.delivery?.shipped_at ?? null,
      receivedConfirmedAt: row.delivery?.received_confirmed_at ?? null,
      trackingStatus: row.delivery?.tracking_status ?? null,
      deliveredAt: row.delivery?.delivered_at ?? null,
      handoverTokenExpiresAt: row.delivery?.handover_token_expires_at ?? null,
      shippingAddress: row.delivery?.shipping_address ?? null,
      shippingRecipientName: row.delivery?.shipping_recipient_name ?? null,
      alreadyReviewed: row.review !== null,
      refundRequestId: row.refund?.id ?? null,
      refundStatus: (row.refund?.status as MyOrder['refundStatus']) ?? null,
      refundReason: row.refund?.reason ?? null,
      refundDetails: row.refund?.details ?? null,
      refundSellerResponse: row.refund?.seller_response ?? null,
      refundAdminNote: row.refund?.admin_note ?? null,
      refundRequestedAt: row.refund?.created_at ?? null,
      refundUpdatedAt: row.refund?.updated_at ?? null,
      returnRequested: row.return !== null,
      returnShippedAt: row.return?.shipped_at ?? null,
      returnReceivedAt: row.return?.received_at ?? null,
      returnAddress: row.return?.return_address ?? null,
      returnRecipientName: row.return?.return_recipient_name ?? null,
    };
  });
}

/** Messages sent to this user that they haven't opened yet. */
export async function fetchUnreadMessageCount(userId: string): Promise<number> {
  const { count, error } = await supabase
    .from('messages')
    .select('id', { count: 'exact', head: true })
    .eq('recipient_id', userId)
    .is('read_at', null);
  if (error) throw error;
  return count ?? 0;
}

export interface AdminActionCounts {
  newFeedback: number;
  openReports: number;
  escalatedRefunds: number;
  failedRefunds: number;
}

/** Admin-only (RLS returns nothing for anyone else): things waiting on a Relay admin. */
export async function fetchAdminActionCounts(): Promise<AdminActionCounts> {
  const head = { count: 'exact' as const, head: true };
  const [reports, escalated, failed, feedback] = await Promise.all([
    supabase.from('listing_reports').select('id', head).eq('status', 'open'),
    supabase.from('refund_requests').select('id', head).eq('status', 'escalated'),
    supabase.from('refund_requests').select('id', head).eq('status', 'failed'),
    supabase.from('feedback_submissions').select('id', head).eq('status', 'new'),
  ]);
  for (const r of [reports, escalated, failed, feedback]) if (r.error) throw r.error;
  return {
    newFeedback: feedback.count ?? 0,
    openReports: reports.count ?? 0,
    escalatedRefunds: escalated.count ?? 0,
    failedRefunds: failed.count ?? 0,
  };
}

// A non-2xx function response doesn't populate `data` — supabase-js puts the
// raw Response on `error.context` — so the function's own message has to be
// read from there, or the person just sees "non-2xx status code".
async function throwFunctionError(error: unknown): Promise<never> {
  const context = (error as { context?: Response }).context;
  if (context && typeof context.json === 'function') {
    const body = await context.json().catch(() => null);
    if (body?.error) throw new Error(body.error);
  }
  throw error;
}

export async function requestRefund(orderId: string, reason: string, details?: string): Promise<void> {
  const { data, error } = await supabase.functions.invoke('request-refund', {
    body: { orderId, reason, details },
  });
  if (error) await throwFunctionError(error);
  if (data?.error) throw new Error(data.error);
}

/** Buyer-only: escalates a declined or unanswered refund request to Relay for review. */
export async function escalateRefundRequest(requestId: string): Promise<void> {
  const { data, error } = await supabase.functions.invoke('escalate-refund-request', {
    body: { requestId },
  });
  if (error) await throwFunctionError(error);
  if (data?.error) throw new Error(data.error);
}

/** Admin-only: closes out an escalated refund request without issuing a refund. */
export async function dismissRefundEscalation(requestId: string, note?: string): Promise<void> {
  const { data, error } = await supabase.functions.invoke('dismiss-refund-escalation', {
    body: { requestId, note },
  });
  if (error) throw error;
  if (data?.error) throw new Error(data.error);
}

export async function respondToRefundRequest(
  requestId: string,
  decision: 'approve' | 'decline',
  note?: string,
): Promise<void> {
  const { data, error } = await supabase.functions.invoke('respond-refund-request', {
    body: { requestId, decision, note },
  });
  if (error) throw error;
  if (data?.error) throw new Error(data.error);
}

export async function requestShippingQuote(orderId: string): Promise<void> {
  const { data, error } = await supabase.functions.invoke('request-shipping-quote', {
    body: { orderId },
  });
  if (error) throw error;
  if (data?.error) throw new Error(data.error);
}

export async function updateDeliveryDetails(
  orderId: string,
  fields: {
    method?: 'collection' | 'courier' | 'freight';
    trackingReference?: string;
    trackingUrl?: string;
    notes?: string;
    addEvidencePath?: string;
    removeEvidencePath?: string;
    markShipped?: boolean;
    markDelivered?: boolean;
  },
): Promise<void> {
  const { data, error } = await supabase.functions.invoke('update-delivery-details', {
    body: {
      orderId,
      method: fields.method,
      trackingReference: fields.trackingReference,
      trackingUrl: fields.trackingUrl,
      notes: fields.notes,
      addEvidencePath: fields.addEvidencePath,
      removeEvidencePath: fields.removeEvidencePath,
      markShipped: fields.markShipped,
      markDelivered: fields.markDelivered,
    },
  });
  if (error) throw error;
  if (data?.error) throw new Error(data.error);
}

/** Buyer marks an order received — releases the held transfer to the seller immediately. */
export async function confirmReceipt(orderId: string): Promise<void> {
  const { data, error } = await supabase.functions.invoke('confirm-receipt', {
    body: { orderId },
  });
  if (error) {
    const context = (error as { context?: Response }).context;
    if (context && typeof context.json === 'function') {
      const body = await context.json().catch(() => null);
      if (body?.error) throw new Error(body.error);
      // Gateway/platform failures (bad token, boot error, timeout) don't use
      // our { error } shape — still say what happened rather than "non-2xx".
      throw new Error(
        `Confirming receipt failed (HTTP ${context.status}${body?.message ? `: ${body.message}` : ''}).`,
      );
    }
    throw error;
  }
  if (data?.error) throw new Error(data.error);
}

/** Seller-only: generates a short-lived handover code for a local-collection order, rendered as a QR code. */
export async function generateHandoverCode(orderId: string): Promise<{ token: string; expiresAt: string }> {
  const { data, error } = await supabase.functions.invoke('generate-handover-code', {
    body: { orderId },
  });
  if (error) throw error;
  if (data?.error) throw new Error(data.error);
  return { token: data.token, expiresAt: data.expiresAt };
}

/** Buyer-only: redeems a handover code scanned from the seller's QR at collection, releasing funds immediately. */
export async function confirmHandover(orderId: string, token: string): Promise<void> {
  const { data, error } = await supabase.functions.invoke('confirm-handover', {
    body: { orderId, token },
  });
  if (error) {
    const context = (error as { context?: Response }).context;
    if (context && typeof context.json === 'function') {
      const body = await context.json().catch(() => null);
      if (body?.error) throw new Error(body.error);
    }
    throw error;
  }
  if (data?.error) throw new Error(data.error);
}

export interface ReturnAddress {
  line1: string;
  line2?: string;
  city?: string;
  postal_code: string;
  country: string;
}

export type HandoverLookup =
  | {
      kind: 'delivery';
      role: 'buyer' | 'seller';
      orderId: string;
      title: string;
      settled: boolean;
      receivedConfirmedAt: string | null;
      shippedAt: string | null;
      method: 'collection' | 'courier' | 'freight' | null;
      expired: boolean;
    }
  | {
      kind: 'return';
      role: 'buyer' | 'seller';
      orderId: string;
      title: string;
      shippedAt: string | null;
      receivedAt: string | null;
      returnAddress: ReturnAddress;
      returnRecipientName: string;
      expired: boolean;
    };

/** Resolves a scanned/opened handover QR token — the landing page for /scan/:token. */
export async function lookupHandoverToken(token: string): Promise<HandoverLookup> {
  const { data, error } = await supabase.functions.invoke('lookup-handover-token', {
    body: { token },
  });
  if (error) {
    const context = (error as { context?: Response }).context;
    if (context && typeof context.json === 'function') {
      const body = await context.json().catch(() => null);
      if (body?.error) throw new Error(body.error);
    }
    throw error;
  }
  if (data?.error) throw new Error(data.error);
  return data as HandoverLookup;
}

/** Seller-only: asks for a pending refund request's item to be returned before refunding. */
export async function requestReturn(
  orderId: string,
  returnAddress: ReturnAddress,
  returnRecipientName: string,
): Promise<{ token: string; expiresAt: string }> {
  const { data, error } = await supabase.functions.invoke('request-return', {
    body: { orderId, returnAddress, returnRecipientName },
  });
  if (error) {
    const context = (error as { context?: Response }).context;
    if (context && typeof context.json === 'function') {
      const body = await context.json().catch(() => null);
      if (body?.error) throw new Error(body.error);
    }
    throw error;
  }
  if (data?.error) throw new Error(data.error);
  return { token: data.token, expiresAt: data.expiresAt };
}

/** Reads the current return handover token for QR display — RLS already permits either side of the order. */
export async function fetchReturnHandoverToken(
  orderId: string,
): Promise<{ token: string; expiresAt: string } | null> {
  const { data, error } = await supabase
    .from('order_returns')
    .select('handover_token, handover_token_expires_at')
    .eq('order_id', orderId)
    .maybeSingle();
  if (error) throw error;
  if (!data?.handover_token || !data.handover_token_expires_at) return null;
  return { token: data.handover_token, expiresAt: data.handover_token_expires_at };
}

/** Buyer-only: marks a requested return as posted back — via a button, or from /scan/:token. */
export async function markReturnShipped(orderId: string, token?: string): Promise<void> {
  const { data, error } = await supabase.functions.invoke('mark-return-shipped', {
    body: { orderId, token },
  });
  if (error) {
    const context = (error as { context?: Response }).context;
    if (context && typeof context.json === 'function') {
      const body = await context.json().catch(() => null);
      if (body?.error) throw new Error(body.error);
    }
    throw error;
  }
  if (data?.error) throw new Error(data.error);
}

/** Seller-only: confirms a returned item has arrived — via a button, or from /scan/:token. */
export async function confirmReturnReceived(orderId: string, token?: string): Promise<void> {
  const { data, error } = await supabase.functions.invoke('confirm-return-received', {
    body: { orderId, token },
  });
  if (error) {
    const context = (error as { context?: Response }).context;
    if (context && typeof context.json === 'function') {
      const body = await context.json().catch(() => null);
      if (body?.error) throw new Error(body.error);
    }
    throw error;
  }
  if (data?.error) throw new Error(data.error);
}

/** Admin-only: refunds a paid order directly, without a buyer having to request it first. */
export async function adminRefundOrder(orderId: string, reason: string): Promise<void> {
  const { data, error } = await supabase.functions.invoke('admin-refund-order', {
    body: { orderId, reason },
  });
  if (error) throw error;
  if (data?.error) throw new Error(data.error);
}

const MAX_EVIDENCE_BYTES = 8 * 1024 * 1024;

/** Uploads a proof-of-shipping file (photo or PDF) to a private, order-scoped bucket. */
export async function uploadDeliveryEvidence(orderId: string, file: File): Promise<string> {
  if (!file.type.startsWith('image/') && file.type !== 'application/pdf') {
    throw new Error('Only images or PDFs can be uploaded as evidence.');
  }
  if (file.size > MAX_EVIDENCE_BYTES) {
    throw new Error('Evidence files must be under 8MB.');
  }
  const ext = file.name.split('.').pop() ?? 'jpg';
  const path = `${orderId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from('delivery-evidence').upload(path, file, {
    cacheControl: '3600',
    upsert: false,
  });
  if (error) throw error;
  await updateDeliveryDetails(orderId, { addEvidencePath: path });
  return path;
}

export async function deleteDeliveryEvidence(orderId: string, path: string): Promise<void> {
  await supabase.storage.from('delivery-evidence').remove([path]);
  await updateDeliveryDetails(orderId, { removeEvidencePath: path });
}

/** Evidence lives in a private bucket — a signed URL is required to view it. */
export async function getDeliveryEvidenceUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage.from('delivery-evidence').createSignedUrl(path, 3600);
  if (error) throw error;
  return data.signedUrl;
}

// --- Offers ---
// A buyer proposes a price on a listing; the seller (or buyer again, after a
// counter) accepts, declines, or counters. Accepting creates a normal
// custom-order invoice under the hood — see accept-offer/index.ts — so once
// an offer is accepted it shows up in fetchMyOrders like any other order.

export async function createOffer(
  listingId: string,
  amount: number,
  currency: Currency,
  message?: string,
): Promise<string> {
  const { data, error } = await supabase.functions.invoke('create-offer', {
    body: { listingId, amount, currency, message },
  });
  if (error) throw error;
  if (data?.error) throw new Error(data.error);
  return data.id as string;
}

export async function acceptOffer(offerId: string): Promise<string> {
  const { data, error } = await supabase.functions.invoke('accept-offer', {
    body: { offerId },
  });
  if (error) throw error;
  if (data?.error) throw new Error(data.error);
  return data.orderId as string;
}

export async function declineOffer(offerId: string): Promise<void> {
  const { data, error } = await supabase.functions.invoke('decline-offer', {
    body: { offerId },
  });
  if (error) throw error;
  if (data?.error) throw new Error(data.error);
}

export async function counterOffer(offerId: string, amount: number): Promise<void> {
  const { data, error } = await supabase.functions.invoke('counter-offer', {
    body: { offerId, amount },
  });
  if (error) throw error;
  if (data?.error) throw new Error(data.error);
}

export async function withdrawOffer(offerId: string): Promise<void> {
  const { data, error } = await supabase.functions.invoke('withdraw-offer', {
    body: { offerId },
  });
  if (error) throw error;
  if (data?.error) throw new Error(data.error);
}

export interface Offer {
  id: string;
  role: 'buyer' | 'seller';
  listingId: string;
  listingTitle: string;
  amount: number;
  currency: Currency;
  message: string | null;
  proposedBy: 'buyer' | 'seller';
  status: 'pending' | 'accepted' | 'declined' | 'withdrawn';
  /** True once the order this offer's acceptance created has actually been paid. */
  orderPaid: boolean;
  counterpartyName: string;
  createdAt: string;
  updatedAt: string;
  photos: string[] | null;
  sport: Sport | null;
  location: string | null;
  country: string | null;
}

interface OfferRow {
  id: string;
  listing_id: string;
  buyer_id: string;
  seller_id: string;
  amount: number;
  currency: string;
  message: string | null;
  proposed_by: 'buyer' | 'seller';
  status: 'pending' | 'accepted' | 'declined' | 'withdrawn';
  created_at: string;
  updated_at: string;
  listing: {
    title: string;
    photos: string[] | null;
    sport: string;
    location: string;
    country: string;
  } | null;
  buyer: { name: string } | null;
  seller: { name: string } | null;
  order: { status: string } | null;
}

const OFFER_SELECT =
  'id, listing_id, buyer_id, seller_id, amount, currency, message, proposed_by, status, created_at, updated_at, listing:listings(title, photos, sport, location, country), buyer:profiles!offers_buyer_id_fkey(name), seller:profiles!offers_seller_id_fkey(name), order:orders(status)';

/** Every offer this user is either side of, most recent activity first. */
export async function fetchMyOffers(userId: string): Promise<Offer[]> {
  const { data, error } = await supabase
    .from('offers')
    .select(OFFER_SELECT)
    .or(`buyer_id.eq.${userId},seller_id.eq.${userId}`)
    .order('updated_at', { ascending: false });
  if (error) throw error;
  return (data as unknown as OfferRow[]).map((row) => ({
    id: row.id,
    role: row.buyer_id === userId ? 'buyer' : 'seller',
    listingId: row.listing_id,
    listingTitle: row.listing?.title ?? 'a listing',
    amount: row.amount,
    currency: row.currency as Currency,
    message: row.message,
    proposedBy: row.proposed_by,
    photos: row.listing?.photos ?? null,
    sport: (row.listing?.sport as Sport | undefined) ?? null,
    location: row.listing?.location ?? null,
    country: row.listing?.country ?? null,
    status: row.status,
    orderPaid: row.order?.status === 'paid',
    counterpartyName: (row.buyer_id === userId ? row.seller?.name : row.buyer?.name) ?? 'Relay member',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}


export async function submitFeedback(input: {
  message: string;
  email: string;
  /** Honeypot: real people never see this field, so it stays empty. */
  website: string;
}): Promise<void> {
  const { error } = await supabase.functions.invoke('submit-feedback', {
    body: {
      message: input.message,
      email: input.email,
      website: input.website,
      pagePath: window.location.pathname,
      viewport: `${window.innerWidth}x${window.innerHeight}`,
    },
  });
  if (error) await throwFunctionError(error);
}

export interface AdminFeedback {
  id: string;
  message: string;
  contactEmail: string | null;
  pagePath: string | null;
  viewport: string | null;
  status: 'new' | 'resolved';
  createdAt: string;
  senderName: string | null;
}

interface AdminFeedbackRow {
  id: string;
  message: string;
  contact_email: string | null;
  page_path: string | null;
  viewport: string | null;
  status: 'new' | 'resolved';
  created_at: string;
  sender: { name: string } | null;
}

export async function fetchAllFeedback(): Promise<AdminFeedback[]> {
  const { data, error } = await supabase
    .from('feedback_submissions')
    .select('id, message, contact_email, page_path, viewport, status, created_at, sender:profiles(name)')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data as unknown as AdminFeedbackRow[]).map((row) => ({
    id: row.id,
    message: row.message,
    contactEmail: row.contact_email,
    pagePath: row.page_path,
    viewport: row.viewport,
    status: row.status,
    createdAt: row.created_at,
    senderName: row.sender?.name ?? null,
  }));
}

export async function updateFeedbackStatus(id: string, status: 'new' | 'resolved'): Promise<void> {
  const { error } = await supabase.from('feedback_submissions').update({ status }).eq('id', id);
  if (error) throw error;
}
