import { ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PartIcon } from '@/components/PartIcon';
import { isAffiliate, productHref, relayHref, type PartProduct } from '@/lib/partsCatalog';

export function PartCard({ product, size }: { product: PartProduct; size?: string }) {
  const affiliate = isAffiliate(product);
  const onRelay = relayHref(product);
  const direct = !product.affiliateUrl.trim() && product.shop;
  return (
    <article className="flex flex-col rounded-2xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-5">
      {product.photo ? (
        <figure>
          <img src={product.photo.src} alt="" loading="lazy" className="h-28 w-full rounded-xl object-cover" />
          <figcaption className="mt-1 text-[10px] leading-tight text-[var(--color-ink-soft)]">
            Photo:{' '}
            <a href={product.photo.source} target="_blank" rel="noopener noreferrer" className="underline">
              {product.photo.author}
            </a>
            ,{' '}
            <a href={product.photo.licenceUrl} target="_blank" rel="noopener noreferrer" className="underline">
              {product.photo.licence}
            </a>
          </figcaption>
        </figure>
      ) : (
        <PartIcon type={product.type} />
      )}
      <p className="mt-4 text-xs uppercase tracking-wide text-[var(--color-ink-soft)]">{product.brand ?? 'Consumable'}</p>
      <h3 className="mt-1 text-base font-medium">{product.name}</h3>
      <p className="mt-2 text-sm text-[var(--color-ink-soft)]">{product.blurb}</p>
      <p className="mt-3 border-t border-[var(--color-line)] pt-3 text-xs text-[var(--color-ink-soft)]">
        <span className="font-medium text-[var(--color-ink)]">Check first: </span>
        {product.check}
      </p>
      <a
        href={productHref(product, size)}
        target="_blank"
        rel={affiliate ? 'sponsored noopener noreferrer' : 'noopener noreferrer'}
        className="mt-4 inline-flex items-center justify-center gap-1.5 self-start rounded-full bg-[var(--color-ink)] px-4 py-2 text-sm font-medium text-white hover:bg-black"
      >
        {affiliate ? 'View at retailer' : direct ? `Find at ${product.shop!.name}` : 'Search for it'}
        <ExternalLink size={13} aria-hidden="true" />
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
      {onRelay && (
        <Link to={onRelay} className="mt-3 text-sm underline text-[var(--color-ink-soft)] hover:text-[var(--color-ink)]">
          See used ones on Relay
        </Link>
      )}
      {affiliate && <p className="mt-2 text-xs text-[var(--color-ink-soft)]">Affiliate link</p>}
    </article>
  );
}
