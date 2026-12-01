import { useState } from 'react';
import { FileText, Loader2 } from 'lucide-react';
import { generateQuotePdf, type Quote } from '@/lib/proFormaPdf';

/**
 * "Generate Grant / Club Quote (PDF)". `buildQuote` runs on click, so callers
 * can fetch extra data (an invoice's listing specs) only when it's wanted.
 */
export function QuoteButton({
  buildQuote,
  compact = false,
  className = '',
}: {
  buildQuote: () => Promise<Quote>;
  compact?: boolean;
  className?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleClick() {
    setError(null);
    setBusy(true);
    try {
      await generateQuotePdf(await buildQuote());
    } catch (err) {
      console.error('quote pdf failed', err);
      setError("Couldn't create the PDF. Try again in a moment.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={className}>
      <button
        type="button"
        onClick={handleClick}
        disabled={busy}
        className={
          compact
            ? 'flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--color-line)] px-3.5 py-1.5 text-xs font-medium text-[var(--color-ink-soft)] hover:border-[var(--color-ink)] hover:text-[var(--color-ink)] disabled:opacity-60'
            : 'flex w-full items-center justify-center gap-2 rounded-full border border-[var(--color-line)] px-4 py-2.5 text-sm font-medium text-[var(--color-ink)] hover:border-[var(--color-ink)] disabled:opacity-60'
        }
      >
        {busy ? <Loader2 size={compact ? 13 : 15} className="animate-spin" aria-hidden="true" /> : <FileText size={compact ? 13 : 15} aria-hidden="true" />}
        {compact ? 'Quote (PDF)' : 'Generate Grant / Club Quote (PDF)'}
      </button>
      {error && <p role="alert" className="mt-2 text-xs text-[var(--color-brand-dark)]">{error}</p>}
    </div>
  );
}
