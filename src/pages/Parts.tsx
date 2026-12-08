import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import {
  AMAZON_ASSOCIATE_TAG,
  PARTS_GROUPS,
  PART_TYPES,
  WHEEL_SIZES,
  hasAnyAffiliate,
  searchHref,
} from '@/lib/partsCatalog';
import { searchParts } from '@/lib/partsSearch';
import { PartCard } from '@/components/PartCard';

function Chip({ pressed, onClick, children }: { pressed: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={`rounded-full border px-3.5 py-1.5 text-sm ${
        pressed
          ? 'border-[var(--color-ink)] bg-[var(--color-ink)] text-white'
          : 'border-[var(--color-line)] bg-[var(--color-paper-raised)] hover:border-[var(--color-ink)]'
      }`}
    >
      {children}
    </button>
  );
}

export function Parts() {
  useEffect(() => {
    document.title = 'Maintenance & Consumables Hub | Relay Adaptive';
  }, []);

  // Filters live in the address, so a search can be shared or bookmarked.
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const sport = PARTS_GROUPS.find((g) => g.id === params.get('sport'))?.id ?? null;
  const type = PART_TYPES.find((t) => t.id === params.get('type'))?.id ?? null;
  const size = WHEEL_SIZES.find((s) => s === params.get('size')) ?? '';

  const set = (key: string, value: string | null) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: true },
    );

  const matches = searchParts(query, sport, type);
  const filtering = Boolean(query.trim() || sport || type);

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl sm:text-4xl">Maintenance &amp; Consumables Hub</h1>
      <p className="mt-3 max-w-2xl text-[var(--color-ink-soft)]">
        The parts that wear out first on adaptive sports equipment. Always check the size marked on your
        current part before you order.
      </p>

      <form role="search" onSubmit={(e) => e.preventDefault()} className="mt-6 flex flex-col gap-3 sm:flex-row">
        <label className="relative flex-1">
          <span className="sr-only">Search parts</span>
          <Search
            size={16}
            aria-hidden="true"
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[var(--color-ink-soft)]"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => set('q', e.target.value)}
            placeholder="Try puncture, bearings or racing tyres"
            className="w-full rounded-full border border-[var(--color-line)] bg-[var(--color-paper-raised)] py-2.5 pl-11 pr-4 text-base"
          />
        </label>
        <label className="flex items-center gap-2 text-sm">
          Wheel size
          <select
            value={size}
            onChange={(e) => set('size', e.target.value)}
            className="rounded-full border border-[var(--color-line)] bg-[var(--color-paper-raised)] px-3 py-2.5 text-base"
          >
            <option value="">Any</option>
            {WHEEL_SIZES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
      </form>
      {size && (
        <p className="mt-2 text-xs text-[var(--color-ink-soft)]">
          {size} is added to tyre and inner tube searches. Check the retailer's listing matches it.
        </p>
      )}

      <div role="group" aria-label="Filter by sport" className="mt-4 flex flex-wrap gap-2">
        {PARTS_GROUPS.map((g) => (
          <Chip key={g.id} pressed={sport === g.id} onClick={() => set('sport', sport === g.id ? null : g.id)}>
            {g.label}
          </Chip>
        ))}
      </div>
      <div role="group" aria-label="Filter by part type" className="mt-2 flex flex-wrap gap-2">
        {PART_TYPES.map((t) => (
          <Chip key={t.id} pressed={type === t.id} onClick={() => set('type', type === t.id ? null : t.id)}>
            {t.label}
          </Chip>
        ))}
      </div>

      <p role="status" className="mt-6 text-sm text-[var(--color-ink-soft)]">
        {filtering && (matches.length === 1 ? '1 part found' : `${matches.length} parts found`)}
      </p>
      {filtering && (
        <button type="button" onClick={() => setParams({}, { replace: true })} className="mt-1 text-sm underline">
          Clear search and filters
        </button>
      )}

      {matches.length === 0 && (
        <div className="mt-5 rounded-2xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-6">
          <h2 className="text-lg">We haven't listed that yet</h2>
          <p className="mt-2 text-sm text-[var(--color-ink-soft)]">
            Try fewer words or clear a filter. You can also search for it elsewhere, or email{' '}
            <a href="mailto:help@relayadaptive.com" className="underline">
              help@relayadaptive.com
            </a>{' '}
            to tell us what to add.
          </p>
          {query.trim() && (
            <a
              href={searchHref(`${query.trim()} ${size}`.trim())}
              target="_blank"
              rel={AMAZON_ASSOCIATE_TAG ? 'sponsored noopener noreferrer' : 'noopener noreferrer'}
              className="mt-4 inline-block rounded-full bg-[var(--color-ink)] px-4 py-2 text-sm font-medium text-white hover:bg-black"
            >
              Search for "{query.trim()}"<span className="sr-only"> (opens in a new tab)</span>
            </a>
          )}
          {query.trim() && AMAZON_ASSOCIATE_TAG && (
            <p className="mt-2 text-xs text-[var(--color-ink-soft)]">Affiliate link</p>
          )}
        </div>
      )}

      {PARTS_GROUPS.map((group) => {
        const products = matches.filter((m) => m.groupId === group.id).map((m) => m.product);
        if (products.length === 0) return null;
        return (
          <section key={group.id} id={group.id} className="mt-10 scroll-mt-24">
            <h2 className="text-2xl">{group.label}</h2>
            {!filtering && <p className="mt-2 max-w-2xl text-sm text-[var(--color-ink-soft)]">{group.intro}</p>}
            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {products.map((p) => (
                <PartCard key={p.id} product={p} size={size} />
              ))}
            </div>
          </section>
        );
      })}

      {hasAnyAffiliate() && (
        <p className="mt-12 border-t border-[var(--color-line)] pt-4 text-xs text-[var(--color-ink-soft)]">
          Some links on this page are affiliate links. If you buy through them, Relay may earn a
          commission at no extra cost to you. It doesn't change what we list.
          {AMAZON_ASSOCIATE_TAG && ' As an Amazon Associate I earn from qualifying purchases.'}
        </p>
      )}
    </div>
  );
}
