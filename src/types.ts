export type Sport =
  | 'basketball'
  | 'rugby'
  | 'racing'
  | 'handcycling'
  | 'boccia'
  | 'swimming'
  | 'tennis'
  | 'everyday'
  | 'power'
  | 'other';

export type Condition = 'new' | 'like-new' | 'good' | 'fair';
export type StorageCondition = 'indoors' | 'garage-shed' | 'outdoors-covered' | 'storage-unit';

export type Currency = 'GBP' | 'USD' | 'EUR' | 'AUD' | 'CAD';

export interface Measurement {
  label: string;
  value: string;
}

export interface Seller {
  id: string;
  name: string;
  verified: boolean;
  club?: string;
  rating: number;
  salesCount: number;
  memberSince: string;
  payoutsEnabled?: boolean;
  avatarUrl?: string | null;
}

// Structured, numeric spec fields — additive to the freeform `measurements`
// list. These are what let Browse actually filter/match by fit, rather than
// relying on a human reading a text description.
export interface StructuredSpec {
  seatWidthCm?: number;
  seatDepthCm?: number;
  weightCapacityKg?: number;
  minUserHeightCm?: number;
  maxUserHeightCm?: number;
  minUserWeightKg?: number;
  maxUserWeightKg?: number;
}

export interface Listing extends StructuredSpec {
  id: string;
  title: string;
  sport: Sport;
  category: string;
  condition: Condition;
  /** Month the item was bought new, as YYYY-MM-01. Optional. */
  boughtNewOn?: string | null;
  storageCondition?: StorageCondition | null;
  price: number | null;
  currency: Currency;
  description: string;
  measurements: Measurement[];
  location: string;
  country: string;
  shipsInternationally: boolean;
  seller: Seller;
  postedAt: string;
  featured?: boolean;
  photos?: string[];
  feeStatus?: 'exempt' | 'pending' | 'paid';
  soldAt?: string | null;
  bundleId?: string | null;
  /** Defaults true (treat missing as true) — demo listings don't set it. */
  sellableIndividually?: boolean;
  /** Defaults to ['courier'] if missing/empty — demo listings don't set it. */
  deliveryMethods?: ('collection' | 'courier' | 'freight')[];
  sellerType?: 'individual' | 'commercial';
  /** False for listings created before the declaration was introduced. */
  legalDeclarationAccepted?: boolean;
  /** Set by a commercial seller — "designed solely for use by a disabled person" under VAT Notice 701/7. */
  vatReliefEligible?: boolean;
}

export interface ClubGearBundle {
  id: string;
  title: string;
  description: string;
  status: 'draft' | 'active' | 'sold' | 'cancelled';
  createdAt: string;
  seller: Seller;
  listings: Listing[];
}

export interface FitProfile {
  primarySport: Sport | null;
  disabilityNotes: string;
  classification: string;
  heightCm: number | null;
  weightKg: number | null;
  seatWidthCm: number | null;
  seatDepthCm: number | null;
  inseamCm: number | null;
  notes: string;
}

export const COUNTRIES = [
  'United Kingdom',
  'United States',
  'Canada',
  'Australia',
  'Netherlands',
  'Ireland',
] as const;

const ALL_SPORTS: { id: Sport; label: string }[] = [
  { id: 'basketball', label: 'Wheelchair basketball' },
  { id: 'rugby', label: 'Wheelchair rugby' },
  { id: 'racing', label: 'Athletics & racing' },
  { id: 'handcycling', label: 'Handcycling' },
  { id: 'boccia', label: 'Boccia' },
  { id: 'swimming', label: 'Para-swimming' },
  { id: 'tennis', label: 'Wheelchair tennis' },
  { id: 'everyday', label: 'Everyday wheelchairs' },
  { id: 'power', label: 'Power add-ons & trikes' },
  { id: 'other', label: 'Other adaptive kit' },
];

// Power add-ons & trikes (add-on power units, power-assist wheels and
// attach-to-chair trikes, not powered wheelchairs or mobility scooters) are
// built but switched off until Stripe confirms in
// writing that used powered mobility aids sold peer-to-peer are acceptable
// (its restricted-business list covers "prescription-only and regulated
// medical devices"). Flip to true to show the category everywhere: Browse,
// both listing forms, alerts, saved searches and the FAQ entry.
export const POWER_AIDS_ENABLED = false;

export const SPORTS: { id: Sport; label: string }[] = ALL_SPORTS.filter(
  (s) => s.id !== 'power' || POWER_AIDS_ENABLED,
);

export const STORAGE_CONDITIONS: { id: StorageCondition; label: string }[] = [
  { id: 'indoors', label: 'Indoors at home' },
  { id: 'garage-shed', label: 'Garage or shed' },
  { id: 'outdoors-covered', label: 'Outdoors, covered' },
  { id: 'storage-unit', label: 'Storage unit' },
];

export const CONDITIONS: { id: Condition; label: string }[] = [
  { id: 'new', label: 'New' },
  { id: 'like-new', label: 'Like new' },
  { id: 'good', label: 'Good' },
  { id: 'fair', label: 'Fair' },
];
