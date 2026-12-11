import type { Sport } from '@/types';

/**
 * Consumables and parts for the Maintenance & Consumables Hub.
 *
 * To turn a card into an affiliate link, paste your tracked URL into its
 * `affiliateUrl`. Left empty, the card falls back to a search for
 * `searchQuery`: on Amazon with your tag if AMAZON_ASSOCIATE_TAG is set,
 * otherwise a plain web search that earns nothing.
 * Edit this file and redeploy; there's no admin screen for it yet.
 *
 * Descriptions are deliberately generic (no sizes, pressures or prices) —
 * fit depends on the wheel and frame, which the buyer has to check.
 */

export type PartsGroupId = 'court' | 'racing' | 'handcycle';

/** Your Amazon.co.uk Associates tag, e.g. 'something-21'. Empty = not joined. */
export const AMAZON_ASSOCIATE_TAG: string = '';

export const PART_TYPES = [
  { id: 'tyres', label: 'Tyres' },
  { id: 'tubes', label: 'Inner tubes' },
  { id: 'bearings', label: 'Bearings' },
  { id: 'grip', label: 'Grips and rims' },
  { id: 'drivetrain', label: 'Drivetrain' },
] as const;

export type PartTypeId = (typeof PART_TYPES)[number]['id'];

export const WHEEL_SIZES = ['20 inch', '24 inch', '25 inch', '26 inch', '700c'];

/** Part types where the wheel size belongs in the retailer search. */
const SIZED_TYPES: PartTypeId[] = ['tyres', 'tubes'];

export interface PartProduct {
  id: string;
  name: string;
  type: PartTypeId;
  brand?: string;
  blurb: string;
  /** Wear and fit note shown on the card. */
  check: string;
  /** Your tracked affiliate link. Empty = plain search link. */
  affiliateUrl: string;
  /** What to search for when there's no affiliate link. */
  searchQuery: string;
  /** A specialist UK shop that stocks this kind of part (plain link, no commission). */
  shop?: { name: string; url: string };
  /** What to look for among used listings on Relay. Empty = no link. */
  relayQuery?: string;
}

const SPOKZ = { name: 'Spokz', url: 'https://www.spokz.co.uk/' };
const DRAFT = { name: 'Draft Wheelchairs', url: 'https://www.draftwheelchairs.com/' };
const tredz = (q: string) => ({ name: 'Tredz', url: `https://www.tredz.co.uk/search?q=${encodeURIComponent(q)}` });

export interface PartsGroup {
  id: PartsGroupId;
  label: string;
  intro: string;
  /** Relay sport categories this group covers (drives the post-checkout widget). */
  sports: Sport[];
  products: PartProduct[];
}

export const PARTS_GROUPS: PartsGroup[] = [
  {
    id: 'court',
    label: 'Court chairs',
    intro: 'Basketball, rugby and tennis chairs take hard side loads and constant turning. Tyres, bearings and rim grip are the first things to wear out.',
    sports: ['basketball', 'rugby', 'tennis'],
    products: [
      {
        id: 'court-schwalbe-right-run',
        type: 'tyres',
        name: 'Schwalbe Right Run tyres',
        brand: 'Schwalbe',
        blurb: 'A widely used wheelchair tyre for everyday and sports chairs.',
        check: 'Match the size marked on your current tyre sidewall (for example 24 x 1).',
        affiliateUrl: '',
        searchQuery: 'Schwalbe Right Run wheelchair tyre',
        shop: SPOKZ,
        relayQuery: 'tyre',
      },
      {
        id: 'court-inner-tubes',
        type: 'tubes',
        name: 'Inner tubes',
        blurb: 'Spare tubes for the day a tyre goes flat mid-session.',
        check: 'Check the tube size and valve type (Schrader or Presta) match your rim.',
        affiliateUrl: '',
        searchQuery: 'wheelchair inner tube',
        shop: SPOKZ,
        relayQuery: 'tube',
      },
      {
        id: 'court-wheel-bearings',
        type: 'bearings',
        name: 'Wheel bearings',
        blurb: 'Sealed bearings for main wheels and castors. A rough or noisy wheel is the usual sign.',
        check: 'Measure the bearing bore and outer diameter, or read them off the old one.',
        affiliateUrl: '',
        searchQuery: 'wheelchair wheel bearings sealed',
        shop: SPOKZ,
        relayQuery: 'wheel',
      },
      {
        id: 'court-pushrim-covers',
        type: 'grip',
        name: 'Push-rim covers',
        blurb: 'Grippy covers that protect hands and give you traction when wet.',
        check: 'Pick the cover that matches your push-rim diameter.',
        affiliateUrl: '',
        searchQuery: 'wheelchair push rim covers grip',
        shop: SPOKZ,
        relayQuery: 'push rim',
      },
    ],
  },
  {
    id: 'racing',
    label: 'Racing chairs',
    intro: 'Racing chairs run narrow, high-pressure tyres and light components, so wear shows up quickly in rolling resistance.',
    sports: ['racing'],
    products: [
      {
        id: 'racing-tyres',
        type: 'tyres',
        name: 'Racing wheelchair tyres',
        blurb: 'Narrow, high-pressure tyres for track and road.',
        check: 'Check whether your wheels take clincher or tubular tyres before ordering.',
        affiliateUrl: '',
        searchQuery: 'racing wheelchair tyres',
        shop: DRAFT,
        relayQuery: 'racing wheel',
      },
      {
        id: 'racing-inner-tubes',
        type: 'tubes',
        name: 'Inner tubes for clincher wheels',
        blurb: 'Light tubes with a long valve for deep-section wheels. Tubular tyres have the tube built in, so this only applies to clincher wheels.',
        check: 'Match the wheel diameter and tyre width, and make sure the valve is long enough for your rim.',
        affiliateUrl: '',
        searchQuery: 'racing wheelchair inner tube presta',
        shop: DRAFT,
      },
      {
        id: 'racing-bearings',
        type: 'bearings',
        name: 'Wheel bearings',
        blurb: 'Low-friction sealed bearings for the hubs.',
        check: 'Measure the bore and outer diameter, or read them off the old one.',
        affiliateUrl: '',
        searchQuery: 'racing wheelchair hub bearings',
        shop: DRAFT,
      },
      {
        id: 'racing-grip-tape',
        type: 'grip',
        name: 'Push-rim grip tape and gloves',
        blurb: 'Replace worn grip tape and gloves to keep a clean, repeatable push.',
        check: 'Tape width and rim diameter vary, so measure your rim first.',
        affiliateUrl: '',
        searchQuery: 'racing wheelchair push rim grip tape',
        shop: DRAFT,
      },
    ],
  },
  {
    id: 'handcycle',
    label: 'Handcycles',
    intro: 'Handcycles wear like a bike: tyres, tubes, chain and bearings, plus grips and bar tape where your hands live.',
    sports: ['handcycling'],
    products: [
      {
        id: 'handcycle-tyres',
        type: 'tyres',
        name: 'Handcycle tyres',
        blurb: 'Road or all-round tyres for the front wheel and rear wheels.',
        check: 'Front and rear wheel sizes often differ. Check each sidewall.',
        affiliateUrl: '',
        searchQuery: 'handcycle tyres',
        shop: tredz('handcycle tyre'),
        relayQuery: 'handcycle',
      },
      {
        id: 'handcycle-inner-tubes',
        type: 'tubes',
        name: 'Inner tubes',
        blurb: 'Spares in the right size and valve type for your wheels.',
        check: 'Match size and valve (Schrader or Presta) for each wheel.',
        affiliateUrl: '',
        searchQuery: 'bicycle inner tube presta',
        shop: tredz('inner tube'),
        relayQuery: 'handcycle',
      },
      {
        id: 'handcycle-chain-lube',
        type: 'drivetrain',
        name: 'Chain and chain lube',
        blurb: 'A fresh chain and regular lube keep the drivetrain quiet and efficient.',
        check: 'Check the chain speed (number of gears) before buying a new chain.',
        affiliateUrl: '',
        searchQuery: 'bicycle chain lubricant wet lube',
        shop: tredz('chain lube'),
      },
      {
        id: 'handcycle-grips',
        type: 'grip',
        name: 'Crank grips and bar tape',
        blurb: 'Fresh grips for the hand cranks and steering when they wear smooth.',
        check: 'Check the grip diameter and whether your cranks take slide-on grips.',
        affiliateUrl: '',
        searchQuery: 'handcycle crank grips',
        relayQuery: 'handcycle',
      },
    ],
  },
];

export function groupForSport(sport: Sport | null | undefined): PartsGroup | null {
  if (!sport) return null;
  return PARTS_GROUPS.find((g) => g.sports.includes(sport)) ?? null;
}

export function searchHref(query: string): string {
  const q = encodeURIComponent(query);
  return AMAZON_ASSOCIATE_TAG
    ? `https://www.amazon.co.uk/s?k=${q}&tag=${encodeURIComponent(AMAZON_ASSOCIATE_TAG)}`
    : `https://www.google.com/search?q=${q}`;
}

/** A wheel size is added to tyre and tube searches; a tracked link is used as it is. */
export function productHref(product: PartProduct, size = ''): string {
  const sized = size && SIZED_TYPES.includes(product.type) ? ` ${size}` : '';
  return product.affiliateUrl.trim() || product.shop?.url || searchHref(product.searchQuery + sized);
}

export function relayHref(product: PartProduct): string | null {
  return product.relayQuery ? `/?q=${encodeURIComponent(product.relayQuery)}` : null;
}

export function isAffiliate(product: PartProduct): boolean {
  return product.affiliateUrl.trim() !== '' || AMAZON_ASSOCIATE_TAG !== '';
}

export function hasAnyAffiliate(): boolean {
  return PARTS_GROUPS.some((g) => g.products.some(isAffiliate));
}
