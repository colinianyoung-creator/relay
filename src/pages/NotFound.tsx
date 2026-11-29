import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { MessageSquarePlus } from 'lucide-react';
import { useFeedback } from '@/lib/feedbackContext';

export function NotFound() {
  const { openFeedback } = useFeedback();

  // The server answers every address with the app, so search engines would
  // otherwise see mistyped URLs as real pages. Tell them to skip this one.
  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex';
    document.head.appendChild(meta);
    return () => {
      meta.remove();
    };
  }, []);

  return (
    <div className="mx-auto max-w-xl px-4 py-20 sm:px-6">
      <p className="mb-3 text-sm font-medium uppercase tracking-[0.14em] text-[var(--color-brand)]">
        Page not found
      </p>
      <h1 className="text-4xl">We can't find that page.</h1>
      <p className="mt-4 text-[15px] leading-relaxed text-[var(--color-ink-soft)]">
        The link may be mistyped, or the listing may have been taken down. Try browsing
        what's available, or tell us if a link we gave you is broken.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link
          to="/"
          className="rounded-full bg-[var(--color-ink)] px-5 py-2.5 text-sm font-medium text-white hover:bg-black"
        >
          Browse equipment
        </Link>
        <Link
          to="/club-gear"
          className="rounded-full border border-[var(--color-line)] px-5 py-2.5 text-sm font-medium text-[var(--color-ink)] hover:bg-[var(--color-line)]/50"
        >
          Club gear
        </Link>
        <button
          type="button"
          onClick={openFeedback}
          className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-line)] px-5 py-2.5 text-sm font-medium text-[var(--color-ink)] hover:bg-[var(--color-line)]/50"
        >
          <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
          Report a broken link
        </button>
      </div>
    </div>
  );
}
