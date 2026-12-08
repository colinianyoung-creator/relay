import { PARTS_GROUPS, PART_TYPES, type PartProduct, type PartsGroupId, type PartTypeId } from '@/lib/partsCatalog';

/** Everyday words people type, mapped to words that appear in the catalogue. */
const SYNONYMS: Record<string, string[]> = {
  tire: ['tyre'],
  tires: ['tyre'],
  puncture: ['tube'],
  punctured: ['tube'],
  flat: ['tube'],
  noisy: ['bearing'],
  grinding: ['bearing'],
  pushrim: ['push'],
  handrim: ['push'],
  glove: ['gloves'],
  lube: ['lube', 'lubricant'],
  oil: ['lube', 'lubricant'],
  handbike: ['handcycle'],
  basketball: ['basketball', 'court'],
  rugby: ['rugby', 'court'],
  tennis: ['tennis', 'court'],
};

/** Words that don't narrow anything down. */
const IGNORED = new Set(['a', 'an', 'the', 'my', 'for', 'and', 'of', 'on', 'wheelchair', 'chair', 'part', 'parts', 'spare', 'spares', 'new']);

const words = (text: string) => text.toLowerCase().match(/[a-z0-9]+/g) ?? [];

/** True if `word` starts some word in the text, allowing for a plural "s". */
function found(haystack: string[], word: string): boolean {
  const stem = word.length > 3 && word.endsWith('s') ? word.slice(0, -1) : word;
  return haystack.some((h) => h.startsWith(stem));
}

export interface PartMatch {
  product: PartProduct;
  groupId: PartsGroupId;
}

export function searchParts(query: string, sport: PartsGroupId | null, type: PartTypeId | null): PartMatch[] {
  const terms = words(query).filter((w) => !IGNORED.has(w));
  return PARTS_GROUPS.filter((g) => !sport || g.id === sport).flatMap((g) =>
    g.products
      .filter((p) => !type || p.type === type)
      .filter((p) => {
        const typeLabel = PART_TYPES.find((t) => t.id === p.type)?.label ?? '';
        const haystack = words(
          [p.name, p.brand, p.blurb, p.searchQuery, typeLabel, g.label, g.sports.join(' ')].join(' '),
        );
        return terms.every((term) => (SYNONYMS[term] ?? [term]).some((w) => found(haystack, w)));
      })
      .map((product) => ({ product, groupId: g.id })),
  );
}
