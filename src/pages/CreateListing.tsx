import { useEffect, useRef, useState } from 'react';
import { PlaceInput } from '@/components/PlaceInput';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ImagePlus, CheckCircle2, Loader2, X } from 'lucide-react';
import { SPORTS, CONDITIONS, STORAGE_CONDITIONS, COUNTRIES, type Sport, type Condition, type StorageCondition, type Currency } from '@/types';
import type { SellerType } from '@/lib/supabaseData';
import { LegalDeclaration } from '@/components/LegalDeclaration';
import { ListingPhoto } from '@/components/ListingPhoto';
import {
  createListing,
  createListingCheckout,
  deleteListingPhoto,
  deletePendingListing,
  fetchListing,
  updateListing,
  uploadListingPhoto,
  redeemPromoCode,
  LISTING_FEE_GBP,
} from '@/lib/supabaseData';
import {
  CURRENCIES,
  MEASUREMENT_FIELDS,
  CATEGORY_LABEL,
  SHOWS_SEAT_FIELDS,
  SHOWS_WEIGHT_CAPACITY,
  SHOWS_USER_RANGE,
} from '@/lib/listingFields';
import { useAuth } from '@/lib/auth';
import { AuthModal } from '@/components/AuthModal';
import { PayoutsGate } from '@/components/PayoutsGate';

// Freight used to be a third, separately-selectable option here but never
// behaved differently from courier anywhere in the app — collapse any
// legacy 'freight' value (from duplicating or editing an old listing) into
// 'courier', and since a listing now only ever offers one method, keep
// just the first.
function normalizeDeliveryMethods(methods?: ('collection' | 'courier' | 'freight')[] | null): ('collection' | 'courier')[] {
  const first = methods?.[0];
  return first === 'collection' ? ['collection'] : ['courier'];
}

export function CreateListing() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [checkoutCancelled, setCheckoutCancelled] = useState(false);
  const [showAuth, setShowAuth] = useState(false);
  const [showPayoutsGate, setShowPayoutsGate] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  // Set once the listing being edited has loaded — distinguishes "create"
  // from "edit" for the rest of the form (hides the free/paid toggle,
  // skips the payouts gate and Stripe redirect, saves in place instead).
  const [editListingId, setEditListingId] = useState<string | null>(null);
  const [existingPhotoUrls, setExistingPhotoUrls] = useState<string[]>([]);
  const [removedExistingPhotoUrls, setRemovedExistingPhotoUrls] = useState<string[]>([]);
  const [sport, setSport] = useState<Sport>('basketball');
  const [condition, setCondition] = useState<Condition>('good');
  // Both optional. boughtNewMonth is the <input type="month"> value (YYYY-MM).
  const [boughtNewMonth, setBoughtNewMonth] = useState('');
  const [storageCondition, setStorageCondition] = useState<StorageCondition | ''>('');
  const [sellerType, setSellerType] = useState<SellerType | ''>('');
  const [sellerTypeError, setSellerTypeError] = useState<string | null>(null);
  const [vatReliefEligible, setVatReliefEligible] = useState(false);
  const [legalAccepted, setLegalAccepted] = useState(false);
  const [legalError, setLegalError] = useState<string | null>(null);
  // Listings created before the declaration existed have none recorded, so
  // editing one asks for it; one that's already accepted doesn't ask again.
  const [legalAlreadyAccepted, setLegalAlreadyAccepted] = useState(false);
  const [isFree, setIsFree] = useState(false);
  const [promoCode, setPromoCode] = useState('');
  const [promoApplied, setPromoApplied] = useState(false);
  const [promoApplying, setPromoApplying] = useState(false);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [currency, setCurrency] = useState<Currency>('GBP');
  const [location, setLocation] = useState('');
  const [country, setCountry] = useState<string>('United Kingdom');
  const [shipsInternationally, setShipsInternationally] = useState(false);
  // A listing offers exactly one of these — freight used to be a third
  // option here, but never behaved differently from courier anywhere in
  // the app (same QR flow, same TTL); dropped rather than keep a choice
  // that was really just a relabelled courier. Existing freight listings
  // and orders still work everywhere else — this only affects new ones.
  const [deliveryMethods, setDeliveryMethods] = useState<('collection' | 'courier')[]>(['courier']);
  const [deliveryMethodsError, setDeliveryMethodsError] = useState<string | null>(null);
  const [measurementValues, setMeasurementValues] = useState<Record<string, string>>({});
  const [seatWidthCm, setSeatWidthCm] = useState('');
  const [seatDepthCm, setSeatDepthCm] = useState('');
  const [weightCapacityKg, setWeightCapacityKg] = useState('');
  const [minUserHeightCm, setMinUserHeightCm] = useState('');
  const [maxUserHeightCm, setMaxUserHeightCm] = useState('');
  const [minUserWeightKg, setMinUserWeightKg] = useState('');
  const [maxUserWeightKg, setMaxUserWeightKg] = useState('');
  const [photoFiles, setPhotoFiles] = useState<File[]>([]);
  const [photoPreviews, setPhotoPreviews] = useState<string[]>([]);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const MAX_PHOTOS = 6;

  useEffect(() => {
    const cancelledId = searchParams.get('cancelled');
    if (!cancelledId) return;
    deletePendingListing(cancelledId).finally(() => {
      setCheckoutCancelled(true);
      setSearchParams((prev) => {
        prev.delete('cancelled');
        return prev;
      });
    });
  }, [searchParams, setSearchParams]);

  // Pre-fills everything except title/price/photos from an existing listing
  // — the "list 12 similar chairs" case is much faster as duplicate-and-tweak
  // than 12 blank forms.
  useEffect(() => {
    const duplicateId = searchParams.get('duplicate');
    if (!duplicateId) return;
    fetchListing(duplicateId).then((source) => {
      if (!source) return;
      setSport(source.sport);
      setCondition(source.condition);
      setBoughtNewMonth(source.boughtNewOn?.slice(0, 7) ?? '');
      setStorageCondition(source.storageCondition ?? '');
      setDescription(source.description);
      setCurrency(source.currency);
      setLocation(source.location);
      setCountry(source.country);
      setShipsInternationally(source.shipsInternationally);
      setDeliveryMethods(normalizeDeliveryMethods(source.deliveryMethods));
      setMeasurementValues(Object.fromEntries(source.measurements.map((m) => [m.label, m.value])));
      setSeatWidthCm(source.seatWidthCm?.toString() ?? '');
      setSeatDepthCm(source.seatDepthCm?.toString() ?? '');
      setWeightCapacityKg(source.weightCapacityKg?.toString() ?? '');
      setMinUserHeightCm(source.minUserHeightCm?.toString() ?? '');
      setMaxUserHeightCm(source.maxUserHeightCm?.toString() ?? '');
      setMinUserWeightKg(source.minUserWeightKg?.toString() ?? '');
      setMaxUserWeightKg(source.maxUserWeightKg?.toString() ?? '');
      setSearchParams((prev) => {
        prev.delete('duplicate');
        return prev;
      });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Edit mode: loads every field (including title/price/photos, which the
  // duplicate flow above deliberately skips) from the existing listing so
  // it can be saved back in place rather than creating a new one.
  useEffect(() => {
    const editId = searchParams.get('edit');
    if (!editId) return;
    fetchListing(editId).then((source) => {
      if (!source) return;
      // A sold listing shouldn't be editable — the buyer paid based on
      // what was posted. The entry point on ListingDetail already hides
      // the link for a sold listing; this is the defensive backstop for
      // someone hitting the URL directly.
      if (source.soldAt) {
        navigate(`/listing/${editId}`, { replace: true });
        return;
      }
      setEditListingId(editId);
      setTitle(source.title);
      setIsFree(source.price === null);
      setPrice(source.price !== null ? String(source.price) : '');
      setSport(source.sport);
      setCondition(source.condition);
      setBoughtNewMonth(source.boughtNewOn?.slice(0, 7) ?? '');
      setStorageCondition(source.storageCondition ?? '');
      setDescription(source.description);
      setCurrency(source.currency);
      setLocation(source.location);
      setCountry(source.country);
      setShipsInternationally(source.shipsInternationally);
      setDeliveryMethods(normalizeDeliveryMethods(source.deliveryMethods));
      setMeasurementValues(Object.fromEntries(source.measurements.map((m) => [m.label, m.value])));
      setSeatWidthCm(source.seatWidthCm?.toString() ?? '');
      setSeatDepthCm(source.seatDepthCm?.toString() ?? '');
      setWeightCapacityKg(source.weightCapacityKg?.toString() ?? '');
      setMinUserHeightCm(source.minUserHeightCm?.toString() ?? '');
      setMaxUserHeightCm(source.maxUserHeightCm?.toString() ?? '');
      setMinUserWeightKg(source.minUserWeightKg?.toString() ?? '');
      setMaxUserWeightKg(source.maxUserWeightKg?.toString() ?? '');
      setExistingPhotoUrls(source.photos ?? []);
      setLegalAlreadyAccepted(!!source.legalDeclarationAccepted);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function addPhotoFiles(files: FileList | null) {
    if (!files) return;
    setPhotoError(null);
    const incoming = Array.from(files);
    const room = MAX_PHOTOS - photoFiles.length - existingPhotoUrls.length;
    if (incoming.length > room) {
      setPhotoError(`Up to ${MAX_PHOTOS} photos — added the first ${room}.`);
    }
    const accepted = incoming.slice(0, room).filter((f) => f.type.startsWith('image/'));
    setPhotoFiles((prev) => [...prev, ...accepted]);
    setPhotoPreviews((prev) => [...prev, ...accepted.map((f) => URL.createObjectURL(f))]);
  }

  function removePhoto(index: number) {
    URL.revokeObjectURL(photoPreviews[index]);
    setPhotoFiles((prev) => prev.filter((_, i) => i !== index));
    setPhotoPreviews((prev) => prev.filter((_, i) => i !== index));
  }

  // Existing photos (edit mode only) aren't deleted from storage until save
  // succeeds — just staged out of the visible/kept list, so closing the tab
  // mid-edit doesn't lose them.
  function removeExistingPhoto(url: string) {
    setExistingPhotoUrls((prev) => prev.filter((u) => u !== url));
    setRemovedExistingPhotoUrls((prev) => [...prev, url]);
  }

  if (submittedId) {
    return (
      <div className="mx-auto max-w-lg px-4 py-24 sm:px-6 text-center">
        <CheckCircle2 className="mx-auto mb-4 text-[var(--color-moss-dark)]" size={40} />
        <h1 className="text-3xl">Listing published</h1>
        <p className="mt-3 text-[var(--color-ink-soft)]">
          Your listing is now live on Relay. We'll email you when someone gets in touch.
        </p>
        {promoApplied && (
          <p className="mt-2 text-sm font-medium text-[var(--color-moss-dark)]">
            Posting fee waived — that was your free listing as one of our first 100 sellers.
          </p>
        )}
        <div className="mt-6 flex justify-center gap-3">
          <Link
            to={`/listing/${submittedId}`}
            className="inline-flex rounded-full bg-[var(--color-brand-dark)] px-5 py-2.5 text-sm font-medium text-white hover:bg-[var(--color-brand-darker)]"
          >
            View your listing
          </Link>
          <Link
            to="/"
            className="inline-flex rounded-full bg-[var(--color-ink)] px-5 py-2.5 text-sm font-medium text-white hover:bg-black"
          >
            Back to browse
          </Link>
        </div>

      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 sm:px-6 text-center">
        <h1 className="text-3xl">Sign in to list equipment</h1>
        <p className="mt-3 text-[var(--color-ink-soft)]">
          Listings are tied to your account so buyers can message you and see your other kit.
        </p>
        <button
          onClick={() => setShowAuth(true)}
          className="mt-6 rounded-full bg-[var(--color-brand-dark)] px-5 py-2.5 text-sm font-medium text-white hover:bg-[var(--color-brand-darker)]"
        >
          Sign in or create an account
        </button>
        {showAuth && <AuthModal onClose={() => setShowAuth(false)} />}
      </div>
    );
  }

  async function handleApplyPromo() {
    if (!promoCode.trim()) return;
    setPromoError(null);
    setPromoApplying(true);
    try {
      const ok = await redeemPromoCode(promoCode);
      if (ok) {
        setPromoApplied(true);
      } else {
        setPromoError("That code isn't valid, has been fully claimed, or you've already used your free listing.");
      }
    } catch (err) {
      setPromoError(err instanceof Error ? err.message : 'Could not check that code.');
    } finally {
      setPromoApplying(false);
    }
  }

  async function publishListing(opts?: { skipPayoutsCheck?: boolean }) {
    const isEditMode = editListingId !== null;
    // Reaching a paid listing already required payouts to be enabled, and a
    // free one never needed them — so editing never needs this gate.
    if (!isEditMode && !opts?.skipPayoutsCheck && !isFree && !profile?.stripe_connect_charges_enabled) {
      setShowPayoutsGate(true);
      return;
    }
    setDeliveryMethodsError(null);
    if (deliveryMethods.length === 0) {
      setDeliveryMethodsError('Pick at least one way buyers can get this from you.');
      return;
    }
    setSellerTypeError(null);
    if (!sellerType) {
      setSellerTypeError('Select who this listing is from before publishing.');
      return;
    }
    setLegalError(null);
    if (!legalAlreadyAccepted && !legalAccepted) {
      setLegalError('Please confirm the declaration above before publishing.');
      return;
    }
    setSubmitError(null);
    setSubmitting(true);
    try {
      const newPhotoUrls: string[] = [];
      for (const file of photoFiles) {
        newPhotoUrls.push(await uploadListingPhoto(user!.id, file));
      }
      const photos = [...existingPhotoUrls, ...newPhotoUrls];
      const fields = {
        photos,
        title,
        sport,
        category: CATEGORY_LABEL[sport],
        condition,
        boughtNewOn: boughtNewMonth ? `${boughtNewMonth}-01` : null,
        storageCondition: storageCondition || null,
        sellerType: sellerType as SellerType,
        legalDeclarationAccepted: legalAlreadyAccepted || legalAccepted,
        vatReliefEligible,
        // Price stays in whatever free/paid category the listing already
        // has in edit mode — the toggle is hidden, so `isFree` here just
        // reflects that starting category, not a live user choice.
        price: isFree ? null : Number(price) || 0,
        currency,
        description,
        measurements: MEASUREMENT_FIELDS[sport]
          .map((label) => ({ label, value: measurementValues[label] ?? '' }))
          .filter((m) => m.value.trim() !== ''),
        location,
        country,
        shipsInternationally,
        deliveryMethods,
        seatWidthCm: seatWidthCm ? Number(seatWidthCm) : null,
        seatDepthCm: seatDepthCm ? Number(seatDepthCm) : null,
        weightCapacityKg: weightCapacityKg ? Number(weightCapacityKg) : null,
        minUserHeightCm: minUserHeightCm ? Number(minUserHeightCm) : null,
        maxUserHeightCm: maxUserHeightCm ? Number(maxUserHeightCm) : null,
        minUserWeightKg: minUserWeightKg ? Number(minUserWeightKg) : null,
        maxUserWeightKg: maxUserWeightKg ? Number(maxUserWeightKg) : null,
      };

      if (isEditMode) {
        await updateListing(editListingId!, fields);
        for (const url of removedExistingPhotoUrls) {
          await deleteListingPhoto(user!.id, url);
        }
        navigate(`/listing/${editListingId}`);
        return;
      }

      const id = await createListing(user!.id, { ...fields, feeWaived: promoApplied });

      if (isFree || promoApplied) {
        setSubmittedId(id);
        setSubmitting(false);
        return;
      }

      // Paid listing: hand off to Stripe. The listing already exists
      // (status 'pending', invisible to everyone but us) so if the
      // buyer abandons checkout, /sell's cancelled-listing handling
      // cleans it up rather than leaving an orphaned draft.
      const origin = window.location.origin;
      const url = await createListingCheckout(
        id,
        `${origin}/sell/confirm?listing_id=${id}`,
        `${origin}/sell?cancelled=${id}`,
      );
      window.location.href = url;
    } catch (err) {
      // Database errors aren't Error instances, so read the message directly.
      const message = (err as { message?: string })?.message ?? 'Something went wrong.';
      if (message.includes('free listing')) setPromoApplied(false);
      setSubmitError(message);
      setSubmitting(false);
    }
  }

  const isEditMode = editListingId !== null;

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl sm:text-4xl">{isEditMode ? 'Edit your listing' : 'List a piece of equipment'}</h1>
      <p className="mt-2 max-w-lg text-[15px] text-[var(--color-ink-soft)]">
        {isEditMode
          ? "Changes save straight to your live listing — buyers who've already messaged or offered won't need to start over."
          : "Give it good measurements and honest photos — that's what gets a fast, well-matched buyer, not a lower price."}
      </p>

      {checkoutCancelled && (
        <p className="mt-4 rounded-xl bg-[var(--color-line)]/40 p-3 text-sm text-[var(--color-ink-soft)]">
          Checkout cancelled — nothing was published or charged. Fill in the form again whenever
          you're ready.
        </p>
      )}

      {showPayoutsGate ? (
        <div className="mt-8">
          <PayoutsGate
            onDone={(enabled) => {
              setShowPayoutsGate(false);
              if (enabled) publishListing({ skipPayoutsCheck: true });
            }}
          />
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            publishListing();
          }}
          className="mt-8 space-y-8"
        >
          <div>
            <p className="mb-2 block text-sm font-medium">
              Photos
              <span className="ml-1.5 font-normal text-[var(--color-ink-soft)]">
                — optional, but real photos get real interest
              </span>
            </p>
            <div className="flex flex-wrap gap-3">
              {existingPhotoUrls.map((url) => (
                <div key={url} className="group relative h-28 w-28 shrink-0">
                  <div className="h-full w-full overflow-hidden rounded-xl bg-[var(--color-paper)]">
                    <img src={url} alt="" className="h-full w-full object-contain" />
                  </div>
                  <button
                    type="button"
                    onClick={() => removeExistingPhoto(url)}
                    aria-label="Remove photo"
                    className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-[var(--color-ink)] text-white shadow-sm hover:bg-black"
                  >
                    <X size={13} />
                  </button>
                </div>
              ))}

              {photoPreviews.map((src, i) => (
                <div key={src} className="group relative h-28 w-28 shrink-0">
                  <div className="h-full w-full overflow-hidden rounded-xl bg-[var(--color-paper)]">
                    <img src={src} alt="" className="h-full w-full object-contain" />
                  </div>
                  <button
                    type="button"
                    onClick={() => removePhoto(i)}
                    aria-label="Remove photo"
                    className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-[var(--color-ink)] text-white shadow-sm hover:bg-black"
                  >
                    <X size={13} />
                  </button>
                </div>
              ))}

              {photoPreviews.length === 0 && existingPhotoUrls.length === 0 && (
                <ListingPhoto sport={sport} className="h-28 w-28 shrink-0 rounded-xl opacity-60" />
              )}

              {photoFiles.length + existingPhotoUrls.length < MAX_PHOTOS && (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex h-28 w-28 shrink-0 flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-[var(--color-line)] text-[var(--color-ink-soft)] hover:border-[var(--color-ink-soft)]"
                >
                  <ImagePlus size={20} />
                  <span className="text-xs">Add photo</span>
                </button>
              )}
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={(e) => {
                addPhotoFiles(e.target.files);
                e.target.value = '';
              }}
              aria-label="Upload photos"
              className="hidden"
            />
            {photoError && (
              <p role="alert" className="mt-2 text-xs text-[var(--color-brand-dark)]">{photoError}</p>
            )}
            {photoPreviews.length === 0 && existingPhotoUrls.length === 0 && (
              <p className="mt-2 text-xs text-[var(--color-ink-soft)]">
                No photos yet — we'll show a placeholder for your sport instead.
              </p>
            )}
          </div>

          <fieldset className="m-0 border-0 p-0">
            <legend className="mb-2 block text-sm font-medium">Who's this listing from?</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {(
                [
                  {
                    value: 'individual',
                    label: 'Private individual / non-profit sports club',
                    hint: 'I am selling my own personal gear or clearing a non-profit club fleet. Sales are generally tax-free.',
                  },
                  {
                    value: 'commercial',
                    label: 'Commercial trader / refurbisher',
                    hint: 'I operate a business buying, refurbishing, and reselling equipment for profit.',
                  },
                ] as const
              ).map((opt) => (
                <label
                  key={opt.value}
                  className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3.5 text-sm ${
                    sellerType === opt.value
                      ? 'border-[var(--color-ink)] bg-[var(--color-paper-raised)]'
                      : 'border-[var(--color-line)] hover:border-[var(--color-ink-soft)]'
                  }`}
                >
                  <input
                    type="radio"
                    name="seller-type"
                    required
                    checked={sellerType === opt.value}
                    onChange={() => setSellerType(opt.value)}
                    className="mt-0.5 h-4 w-4 shrink-0 border-[var(--color-line)]"
                  />
                  <span>
                    <span className="block font-medium text-[var(--color-ink)]">{opt.label}</span>
                    <span className="mt-0.5 block text-xs text-[var(--color-ink-soft)]">{opt.hint}</span>
                  </span>
                </label>
              ))}
            </div>
            <p className="mt-2 text-xs text-[var(--color-ink-soft)]">
              Affects what Relay reports to HMRC, not your price or fees. See the{' '}
              <Link to="/faq#tax" className="underline hover:text-[var(--color-ink)]">
                tax FAQ
              </Link>
              .
            </p>
            {sellerTypeError && (
              <p role="alert" className="mt-2 text-xs text-[var(--color-brand-dark)]">{sellerTypeError}</p>
            )}
            {sellerType === 'commercial' && (
              <label className="mt-3 flex items-start gap-2.5 rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-3.5 text-sm text-[var(--color-ink-soft)]">
                <input
                  type="checkbox"
                  checked={vatReliefEligible}
                  onChange={(e) => setVatReliefEligible(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-[var(--color-line)]"
                />
                <span>
                  This item is designed solely for use by a disabled person — eligible buyers can
                  buy it VAT-free. See the{' '}
                  <Link to="/faq#tax" className="underline hover:text-[var(--color-ink)]">
                    tax FAQ
                  </Link>
                  .
                </span>
              </label>
            )}
          </fieldset>

          <div>
            <label htmlFor="title" className="mb-2 block text-sm font-medium">
              Title
            </label>
            <input
              id="title"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Melrose RX3 Basketball Chair — size 5"
              className="w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] px-4 py-2.5 text-sm outline-none focus:border-[var(--color-ink-soft)]"
            />
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="sport" className="mb-2 block text-sm font-medium">
                Sport
              </label>
              <select
                id="sport"
                value={sport}
                onChange={(e) => {
                  setSport(e.target.value as Sport);
                  setMeasurementValues({});
                }}
                className="w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] px-4 py-2.5 text-sm"
              >
                {SPORTS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="condition" className="mb-2 block text-sm font-medium">
                Condition
              </label>
              <select
                id="condition"
                value={condition}
                onChange={(e) => setCondition(e.target.value as Condition)}
                className="w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] px-4 py-2.5 text-sm"
              >
                {CONDITIONS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="bought-new" className="mb-2 block text-sm font-medium">
                Bought new <span className="font-normal text-[var(--color-ink-soft)]">(optional)</span>
              </label>
              <input
                id="bought-new"
                type="month"
                min="1980-01"
                max={new Date().toISOString().slice(0, 7)}
                value={boughtNewMonth}
                onChange={(e) => setBoughtNewMonth(e.target.value)}
                className="w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] px-4 py-2.5 text-sm"
              />
              <p className="mt-1.5 text-xs text-[var(--color-ink-soft)]">
                The month and year, as best you remember. Buyers use it to judge age and wear.
              </p>
            </div>
            <div>
              <label htmlFor="storage-condition" className="mb-2 block text-sm font-medium">
                How it's been stored <span className="font-normal text-[var(--color-ink-soft)]">(optional)</span>
              </label>
              <select
                id="storage-condition"
                value={storageCondition}
                onChange={(e) => setStorageCondition(e.target.value as StorageCondition | '')}
                className="w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] px-4 py-2.5 text-sm"
              >
                <option value="">Not stated</option>
                {STORAGE_CONDITIONS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
              <p className="mt-1.5 text-xs text-[var(--color-ink-soft)]">
                Damp and cold affect frames, tyres and batteries.
              </p>
            </div>
          </div>

          <div>
            <p className="mb-2 block text-sm font-medium">
              Measurements &amp; specs
            </p>
            <div className="grid grid-cols-2 gap-4 rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-4">
              {MEASUREMENT_FIELDS[sport].map((field) => {
                const fieldId = `measurement-${field.replace(/\s+/g, '-').toLowerCase()}`;
                return (
                  <div key={field}>
                    <label htmlFor={fieldId} className="mb-1 block text-xs text-[var(--color-ink-soft)]">
                      {field}
                    </label>
                    <input
                      id={fieldId}
                      value={measurementValues[field] ?? ''}
                      onChange={(e) =>
                        setMeasurementValues((prev) => ({ ...prev, [field]: e.target.value }))
                      }
                      className="w-full rounded-lg border border-[var(--color-line)] bg-[var(--color-paper)] px-3 py-1.5 text-sm outline-none focus:border-[var(--color-ink-soft)]"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {(SHOWS_SEAT_FIELDS.includes(sport) ||
            SHOWS_WEIGHT_CAPACITY.includes(sport) ||
            SHOWS_USER_RANGE.includes(sport)) && (
            <div>
              <p className="mb-2 block text-sm font-medium">
                Fit &amp; sizing
                <span className="ml-1.5 font-normal text-[var(--color-ink-soft)]">
                  — used to match this listing against a buyer's fit profile
                </span>
              </p>
              <div className="grid grid-cols-2 gap-4 rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-4 sm:grid-cols-4">
                {SHOWS_SEAT_FIELDS.includes(sport) && (
                  <>
                    <div>
                      <label htmlFor="seat-width" className="mb-1 block text-xs text-[var(--color-ink-soft)]">
                        Seat width (cm)
                      </label>
                      <input
                        id="seat-width"
                        type="number"
                        step="0.5"
                        value={seatWidthCm}
                        onChange={(e) => setSeatWidthCm(e.target.value)}
                        className="w-full rounded-lg border border-[var(--color-line)] bg-[var(--color-paper)] px-3 py-1.5 text-sm outline-none focus:border-[var(--color-ink-soft)]"
                      />
                    </div>
                    <div>
                      <label htmlFor="seat-depth" className="mb-1 block text-xs text-[var(--color-ink-soft)]">
                        Seat depth (cm)
                      </label>
                      <input
                        id="seat-depth"
                        type="number"
                        step="0.5"
                        value={seatDepthCm}
                        onChange={(e) => setSeatDepthCm(e.target.value)}
                        className="w-full rounded-lg border border-[var(--color-line)] bg-[var(--color-paper)] px-3 py-1.5 text-sm outline-none focus:border-[var(--color-ink-soft)]"
                      />
                    </div>
                  </>
                )}
                {SHOWS_WEIGHT_CAPACITY.includes(sport) && (
                  <div>
                    <label htmlFor="weight-capacity" className="mb-1 block text-xs text-[var(--color-ink-soft)]">
                      Weight capacity (kg)
                    </label>
                    <input
                      id="weight-capacity"
                      type="number"
                      step="1"
                      value={weightCapacityKg}
                      onChange={(e) => setWeightCapacityKg(e.target.value)}
                      className="w-full rounded-lg border border-[var(--color-line)] bg-[var(--color-paper)] px-3 py-1.5 text-sm outline-none focus:border-[var(--color-ink-soft)]"
                    />
                  </div>
                )}
                {SHOWS_USER_RANGE.includes(sport) && (
                  <>
                    <div>
                      <label htmlFor="min-user-height" className="mb-1 block text-xs text-[var(--color-ink-soft)]">
                        Min. user height (cm)
                      </label>
                      <input
                        id="min-user-height"
                        type="number"
                        step="1"
                        value={minUserHeightCm}
                        onChange={(e) => setMinUserHeightCm(e.target.value)}
                        className="w-full rounded-lg border border-[var(--color-line)] bg-[var(--color-paper)] px-3 py-1.5 text-sm outline-none focus:border-[var(--color-ink-soft)]"
                      />
                    </div>
                    <div>
                      <label htmlFor="max-user-height" className="mb-1 block text-xs text-[var(--color-ink-soft)]">
                        Max. user height (cm)
                      </label>
                      <input
                        id="max-user-height"
                        type="number"
                        step="1"
                        value={maxUserHeightCm}
                        onChange={(e) => setMaxUserHeightCm(e.target.value)}
                        className="w-full rounded-lg border border-[var(--color-line)] bg-[var(--color-paper)] px-3 py-1.5 text-sm outline-none focus:border-[var(--color-ink-soft)]"
                      />
                    </div>
                    <div>
                      <label htmlFor="min-user-weight" className="mb-1 block text-xs text-[var(--color-ink-soft)]">
                        Min. user weight (kg)
                      </label>
                      <input
                        id="min-user-weight"
                        type="number"
                        step="1"
                        value={minUserWeightKg}
                        onChange={(e) => setMinUserWeightKg(e.target.value)}
                        className="w-full rounded-lg border border-[var(--color-line)] bg-[var(--color-paper)] px-3 py-1.5 text-sm outline-none focus:border-[var(--color-ink-soft)]"
                      />
                    </div>
                    <div>
                      <label htmlFor="max-user-weight" className="mb-1 block text-xs text-[var(--color-ink-soft)]">
                        Max. user weight (kg)
                      </label>
                      <input
                        id="max-user-weight"
                        type="number"
                        step="1"
                        value={maxUserWeightKg}
                        onChange={(e) => setMaxUserWeightKg(e.target.value)}
                        className="w-full rounded-lg border border-[var(--color-line)] bg-[var(--color-paper)] px-3 py-1.5 text-sm outline-none focus:border-[var(--color-ink-soft)]"
                      />
                    </div>
                  </>
                )}
              </div>
              <p className="mt-2 text-xs text-[var(--color-ink-soft)]">
                Leave anything blank you're not sure of — it just won't be used for matching.
              </p>
            </div>
          )}

          <div>
            <label htmlFor="description" className="mb-2 block text-sm font-medium">
              Description
            </label>
            <textarea
              id="description"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              placeholder="Why you're selling, how it's been used, anything a buyer should know before travelling to view it."
              className="w-full resize-none rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] px-4 py-2.5 text-sm outline-none focus:border-[var(--color-ink-soft)]"
            />
          </div>

          <div>
            <label htmlFor="price" className="mb-2 block text-sm font-medium">Price</label>
            <div className="flex items-center gap-3">
              <select
                aria-label="Currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value as Currency)}
                disabled={isFree}
                className="rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] px-3 py-2.5 text-sm disabled:opacity-40"
              >
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <input
                id="price"
                type="number"
                min={0}
                required={!isFree}
                disabled={isFree}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="0"
                className="flex-1 rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] px-4 py-2.5 text-sm outline-none focus:border-[var(--color-ink-soft)] disabled:opacity-40"
              />
              {!isEditMode && (
                <label className="flex items-center gap-2 whitespace-nowrap text-sm text-[var(--color-ink-soft)]">
                  <input
                    type="checkbox"
                    checked={isFree}
                    onChange={(e) => setIsFree(e.target.checked)}
                    className="h-4 w-4 rounded border-[var(--color-line)]"
                  />
                  Free / donation
                </label>
              )}
            </div>
            <p className="mt-2 text-xs text-[var(--color-ink-soft)]">
              {isEditMode
                ? isFree
                  ? "This listing was posted free — it can't be switched to paid here."
                  : "The price can be changed, but a free listing can't be switched to paid (or vice versa) after posting."
                : isFree
                  ? "Free and donation listings don't pay a posting fee."
                  : `A flat £${LISTING_FEE_GBP} posting fee applies at checkout, whatever this listing's price or currency.`}
            </p>
          </div>

          {!isEditMode && !isFree && (
            <div>
              <label htmlFor="promo" className="mb-2 block text-sm font-medium">
                Promo code
                <span className="ml-1.5 font-normal text-[var(--color-ink-soft)]">— optional</span>
              </label>
              {promoApplied ? (
                <p className="flex items-center gap-1.5 text-sm font-medium text-[var(--color-moss-dark)]">
                  <CheckCircle2 size={15} /> RELAY100 applied — this listing's £{LISTING_FEE_GBP} fee is waived.
                </p>
              ) : (
                <>
                  <div className="flex gap-2">
                    <input
                      id="promo"
                      value={promoCode}
                      onChange={(e) => {
                        setPromoCode(e.target.value);
                        setPromoError(null);
                      }}
                      placeholder="RELAY100"
                      className="flex-1 rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] px-4 py-2.5 text-sm outline-none focus:border-[var(--color-ink-soft)]"
                    />
                    <button
                      type="button"
                      onClick={handleApplyPromo}
                      disabled={promoApplying || !promoCode.trim()}
                      className="flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-[var(--color-line)] px-4 py-2.5 text-sm font-medium text-[var(--color-ink-soft)] hover:border-[var(--color-ink)] hover:text-[var(--color-ink)] disabled:opacity-50"
                    >
                      {promoApplying && <Loader2 size={14} className="animate-spin" />}
                      Apply
                    </button>
                  </div>
                  {promoError && <p role="alert" className="mt-2 text-xs text-[var(--color-brand-dark)]">{promoError}</p>}
                </>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="location" className="mb-2 block text-sm font-medium">
                Town or city
              </label>
              <PlaceInput
                id="location"
                value={location}
                onChange={setLocation}
                onPlacePicked={(place) => setCountry(place.country)}
                placeholder="Start typing a town or city"
              />
              <p className="mt-1.5 text-xs text-[var(--color-ink-soft)]">
                Your exact address is never shown publicly.
              </p>
            </div>
            <div>
              <label htmlFor="country" className="mb-2 block text-sm font-medium">
                Country
              </label>
              <select
                id="country"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] px-4 py-2.5 text-sm"
              >
                {COUNTRIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <fieldset className="m-0 border-0 p-0">
            <legend className="mb-2 block text-sm font-medium">
              How can buyers get this from you?
            </legend>
            <div className="flex flex-wrap gap-4">
              {(
                [
                  { value: 'collection', label: 'Local collection' },
                  { value: 'courier', label: 'Courier or parcel' },
                ] as const
              ).map((opt) => (
                <label key={opt.value} className="flex items-center gap-2 text-sm text-[var(--color-ink-soft)]">
                  <input
                    type="radio"
                    name="delivery-method"
                    checked={deliveryMethods.includes(opt.value)}
                    onChange={() => setDeliveryMethods([opt.value])}
                    className="h-4 w-4 border-[var(--color-line)]"
                  />
                  {opt.label}
                </label>
              ))}
            </div>
            {deliveryMethodsError && (
              <p role="alert" className="mt-2 text-xs text-[var(--color-brand-dark)]">{deliveryMethodsError}</p>
            )}
          </fieldset>

          <label className="flex items-center gap-2 text-sm text-[var(--color-ink-soft)]">
            <input
              type="checkbox"
              checked={shipsInternationally}
              onChange={(e) => setShipsInternationally(e.target.checked)}
              className="h-4 w-4 rounded border-[var(--color-line)]"
            />
            I'm willing to ship this internationally (buyer usually covers freight)
          </label>

          {!legalAlreadyAccepted && (
            <LegalDeclaration checked={legalAccepted} onChange={setLegalAccepted} error={legalError} />
          )}

          {submitError && <p role="alert" className="text-sm text-[var(--color-brand-dark)]">{submitError}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-[var(--color-brand-dark)] px-5 py-3 text-sm font-medium text-white hover:bg-[var(--color-brand-darker)] disabled:opacity-60 sm:w-auto"
          >
            {submitting && <Loader2 size={15} className="animate-spin" />}
            {isEditMode
              ? 'Save changes'
              : isFree || promoApplied
                ? 'Publish listing'
                : `Continue to payment (£${LISTING_FEE_GBP})`}
          </button>
        </form>
      )}
    </div>
  );
}
