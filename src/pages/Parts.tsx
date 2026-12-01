import { useEffect } from 'react';
import { PARTS_GROUPS, hasAnyAffiliate } from '@/lib/partsCatalog';
import { PartCard } from '@/components/PartCard';

export function Parts() {
  useEffect(() => {
    document.title = 'Maintenance & Consumables Hub | Relay Adaptive';
  }, []);

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl sm:text-4xl">Maintenance &amp; Consumables Hub</h1>
      <p className="mt-3 max-w-2xl text-[var(--color-ink-soft)]">
        The parts that wear out first on adaptive sports equipment, grouped by sport. Always check the
        size marked on your current part before you order.
      </p>

      <nav aria-label="Jump to a sport" className="mt-6 flex flex-wrap gap-2">
        {PARTS_GROUPS.map((g) => (
          <a
            key={g.id}
            href={`#${g.id}`}
            className="rounded-full border border-[var(--color-line)] bg-[var(--color-paper-raised)] px-3.5 py-1.5 text-sm hover:border-[var(--color-ink)]"
          >
            {g.label}
          </a>
        ))}
      </nav>

      {PARTS_GROUPS.map((group) => (
        <section key={group.id} id={group.id} className="mt-12 scroll-mt-24">
          <h2 className="text-2xl">{group.label}</h2>
          <p className="mt-2 max-w-2xl text-sm text-[var(--color-ink-soft)]">{group.intro}</p>
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {group.products.map((p) => (
              <PartCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      ))}

      {hasAnyAffiliate() && (
        <p className="mt-12 border-t border-[var(--color-line)] pt-4 text-xs text-[var(--color-ink-soft)]">
          Some links on this page are affiliate links. If you buy through them, Relay may earn a
          commission at no extra cost to you. It doesn't change what we list.
        </p>
      )}
    </div>
  );
}
