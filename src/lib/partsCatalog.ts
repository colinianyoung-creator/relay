import type { Sport } from '@/types';

/**
 * Consumables and parts for the Maintenance & Consumables Hub.
 *
 * To turn a card into an affiliate link, paste your tracked URL into its
 * `affiliateUrl`. Left empty, the card falls back to a plain retailer search
 * for `searchQuery`, which earns nothing and is not labelled as affiliate.
 * Edit this file and redeploy; there's no admin screen for it yet.
 *
 * Descriptions are deliberately generic (no sizes, pressures or prices) —
 * fit depends on the wheel and frame, which the buyer has to check.
 */

export type PartsGroupId = 'court' | 'racing' | 'handcycle';

export interface PartProduct {
  id: string;
  name: string;
  brand?: string;
  blurb: string;
  /** Wear and fit note shown on the card. */
  check: string;
  /** Your tracked affiliate link. Empty = plain search link. */
  affiliateUrl: string;
  /** What to search for when there's no affiliate link. */
  searchQuery: string;
}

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
        name: 'Schwalbe Right Run tyres',
        brand: 'Schwalbe',
        blurb: 'A widely used wheelchair tyre for everyday and sports chairs.',
        check: 'Match the size marked on your current tyre sidewall (for example 24 x 1).',
        affiliateUrl: '',
        searchQuery: 'Schwalbe Right Run wheelchair tyre',
      },
      {
        id: 'court-inner-tubes',
        name: 'Inner tubes',
        blurb: 'Spare tubes for the day a tyre goes flat mid-session.',
        check: 'Check the tube size and valve type (Schrader or Presta) match your rim.',
        affiliateUrl: '',
        searchQuery: '24 inch wheelchair inner tube',
      },
      {
        id: 'court-wheel-bearings',
        name: 'Wheel bearings',
        blurb: 'Sealed bearings for main wheels and castors. A rough or noisy wheel is the usual sign.',
        check: 'Measure the bearing bore and outer diameter, or read them off the old one.',
        affiliateUrl: '',
        searchQuery: 'wheelchair wheel bearings sealed',
      },
      {
        id: 'court-pushrim-covers',
        name: 'Push-rim covers',
        blurb: 'Grippy covers that protect hands and give you traction when wet.',
        check: 'Pick the cover that matches your push-rim diameter.',
        affiliateUrl: '',
        searchQuery: 'wheelchair push rim covers grip',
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
        name: 'Racing wheelchair tyres',
        blurb: 'Narrow, high-pressure tyres for track and road.',
        check: 'Check whether your wheels take clincher or tubular tyres before ordering.',
        affiliateUrl: '',
        searchQuery: 'racing wheelchair tyres',
      },
      {
        id: 'racing-inner-tubes',
        name: 'High-pressure inner tubes',
        blurb: 'Light tubes with a long valve for deep-section wheels.',
        check: 'Match the wheel diameter and tyre width, and make sure the valve is long enough for your rim.',
        affiliateUrl: '',
        searchQuery: 'racing wheelchair inner tube presta',
      },
      {
        id: 'racing-bearings',
        name: 'Wheel bearings',
        blurb: 'Low-friction sealed bearings for the hubs.',
        check: 'Measure the bore and outer diameter, or read them off the old one.',
        affiliateUrl: '',
        searchQuery: 'racing wheelchair hub bearings',
      },
      {
        id: 'racing-grip-tape',
        name: 'Push-rim grip tape and gloves',
        blurb: 'Replace worn grip tape and gloves to keep a clean, repeatable push.',
        check: 'Tape width and rim diameter vary, so measure your rim first.',
        affiliateUrl: '',
        searchQuery: 'racing wheelchair push rim grip tape',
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
        name: 'Handcycle tyres',
        blurb: 'Road or all-round tyres for the front wheel and rear wheels.',
        check: 'Front and rear wheel sizes often differ. Check each sidewall.',
        affiliateUrl: '',
        searchQuery: 'handcycle tyres',
      },
      {
        id: 'handcycle-inner-tubes',
        name: 'Inner tubes',
        blurb: 'Spares in the right size and valve type for your wheels.',
        check: 'Match size and valve (Schrader or Presta) for each wheel.',
        affiliateUrl: '',
        searchQuery: 'bicycle inner tube 20 inch presta',
      },
      {
        id: 'handcycle-chain-lube',
        name: 'Chain and chain lube',
        blurb: 'A fresh chain and regular lube keep the drivetrain quiet and efficient.',
        check: 'Check the chain speed (number of gears) before buying a new chain.',
        affiliateUrl: '',
        searchQuery: 'bicycle chain lubricant wet lube',
      },
      {
        id: 'handcycle-grips',
        name: 'Crank grips and bar tape',
        blurb: 'Fresh grips for the hand cranks and steering when they wear smooth.',
        check: 'Check the grip diameter and whether your cranks take slide-on grips.',
        affiliateUrl: '',
        searchQuery: 'handcycle crank grips',
      },
    ],
  },
];

export function groupForSport(sport: Sport | null | undefined): PartsGroup | null {
  if (!sport) return null;
  return PARTS_GROUPS.find((g) => g.sports.includes(sport)) ?? null;
}

export function productHref(product: PartProduct): string {
  return product.affiliateUrl.trim() || `https://www.google.com/search?q=${encodeURIComponent(product.searchQuery)}`;
}

export function isAffiliate(product: PartProduct): boolean {
  return product.affiliateUrl.trim() !== '';
}

export function hasAnyAffiliate(): boolean {
  return PARTS_GROUPS.some((g) => g.products.some(isAffiliate));
}
