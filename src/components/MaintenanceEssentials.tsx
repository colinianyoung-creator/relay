import { Link } from 'react-router-dom';
import { Wrench } from 'lucide-react';
import { groupForSport, isAffiliate, productHref } from '@/lib/partsCatalog';
import type { Sport } from '@/types';

/** Compact "Match-Ready Maintenance Essentials" for the post-purchase screen. */
export function MaintenanceEssentials({ sport }: { sport: Sport | null }) {
  const group = groupForSport(sport);
  if (!group) return null;

  return (
    <section
      aria-labelledby="maintenance-essentials"
      className="mx-auto mt-10 max-w-md rounded-2xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-5 text-left"
    >
      <h2 id="maintenance-essentials" className="flex items-center gap-2 text-base font-medium">
        <Wrench size={16} aria-hidden="true" className="text-[var(--color-brand-dark)]" />
        Match-Ready Maintenance Essentials
      </h2>
      <p className="mt-1 text-sm text-[var(--color-ink-soft)]">
        Spares worth having for your {group.label.toLowerCase()}.
      </p>
      <ul className="mt-3 divide-y divide-[var(--color-line)]">
        {group.products.map((p) => (
          <li key={p.id}>
            <a
              href={productHref(p)}
              target="_blank"
              rel={isAffiliate(p) ? 'sponsored noopener noreferrer' : 'noopener noreferrer'}
              className="flex items-center justify-between gap-3 py-2.5 text-sm hover:text-[var(--color-brand-dark)]"
            >
              {p.name}
              <span aria-hidden="true">→</span>
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </li>
        ))}
      </ul>
      {group.products.some(isAffiliate) && (
        <p className="mt-2 text-xs text-[var(--color-ink-soft)]">Affiliate links: Relay may earn a commission.</p>
      )}
      <Link to={`/parts#${group.id}`} className="mt-3 inline-block text-sm underline hover:text-[var(--color-ink)]">
        See all {group.label.toLowerCase()} parts
      </Link>
    </section>
  );
}
