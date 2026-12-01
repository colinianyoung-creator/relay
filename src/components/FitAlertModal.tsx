import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { X, Loader2, CheckCircle2 } from 'lucide-react';
import { createFitAlert } from '@/lib/fitAlerts';
import { useModalA11y } from '@/lib/useModalA11y';
import { SPORTS, type Sport } from '@/types';

const INPUT =
  'w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-paper)] px-3.5 py-2 text-sm outline-none focus:border-[var(--color-ink-soft)]';

function toNumber(v: string): number | null {
  return v.trim() === '' ? null : Number(v);
}

export function FitAlertModal({
  userId,
  initialSport,
  initialSeatWidthCm,
  onClose,
}: {
  userId: string;
  initialSport: Sport | null;
  /** From the buyer's fit profile; we offer a ±2 cm range around it. */
  initialSeatWidthCm: number | null;
  onClose: () => void;
}) {
  const [sport, setSport] = useState<Sport | ''>(initialSport ?? '');
  const [minWidth, setMinWidth] = useState(initialSeatWidthCm ? String(initialSeatWidthCm - 2) : '');
  const [maxWidth, setMaxWidth] = useState(initialSeatWidthCm ? String(initialSeatWidthCm + 2) : '');
  const [camber, setCamber] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const containerRef = useModalA11y(onClose);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const min = toNumber(minWidth);
    const max = toNumber(maxWidth);
    const camberAngle = toNumber(camber);

    if (!sport && min === null && max === null && camberAngle === null) {
      setError('Choose a sport or add at least one measurement, or this alert would match everything.');
      return;
    }
    if ([min, max].some((n) => n !== null && (n < 20 || n > 80))) {
      setError('Seat width should be between 20 and 80 cm.');
      return;
    }
    if (min !== null && max !== null && min > max) {
      setError('The smallest seat width is bigger than the largest. Swap them and try again.');
      return;
    }
    if (camberAngle !== null && (camberAngle < 0 || camberAngle > 30)) {
      setError('Camber should be between 0° and 30°.');
      return;
    }

    setSaving(true);
    try {
      await createFitAlert(userId, {
        sport: sport || null,
        minSeatWidthCm: min,
        maxSeatWidthCm: max,
        camberAngle,
      });
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save that alert. Try again in a moment.");
    } finally {
      setSaving(false);
    }
  }

  return createPortal(
    <div
      ref={containerRef}
      tabIndex={-1}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="fit-alert-title"
        className="w-full max-w-sm rounded-2xl bg-[var(--color-paper-raised)] p-6 shadow-xl"
      >
        <div className="mb-5 flex items-center justify-between">
          <h2 id="fit-alert-title" className="text-xl">Save a fit alert</h2>
          <button onClick={onClose} aria-label="Close" className="text-[var(--color-ink-soft)] hover:text-[var(--color-ink)]">
            <X size={18} />
          </button>
        </div>

        {done ? (
          <div className="flex flex-col items-center gap-3 py-4 text-center">
            <CheckCircle2 className="text-[var(--color-moss-dark)]" size={32} />
            <p className="text-sm text-[var(--color-ink-soft)]">
              Alert saved. We'll email you when a listing with matching measurements goes live. Manage
              or remove it in the Saved tab of{' '}
              <Link to="/account" className="underline hover:text-[var(--color-ink)]">your account</Link>.
            </p>
            <button
              onClick={onClose}
              className="mt-2 rounded-full bg-[var(--color-ink)] px-4 py-2 text-sm font-medium text-white hover:bg-black"
            >
              Close
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <p className="text-xs text-[var(--color-ink-soft)]">
              We only email when a listing states the measurements you set, so a match is a real fit
              on the numbers, not a guess.
            </p>
            <div>
              <label htmlFor="fa-sport" className="mb-1 block text-xs text-[var(--color-ink-soft)]">Sport</label>
              <select id="fa-sport" value={sport} onChange={(e) => setSport(e.target.value as Sport | '')} className={INPUT}>
                <option value="">Any sport</option>
                {SPORTS.map((s) => (
                  <option key={s.id} value={s.id}>{s.label}</option>
                ))}
              </select>
            </div>
            <fieldset>
              <legend className="mb-1 block text-xs text-[var(--color-ink-soft)]">Seat width (cm)</legend>
              <div className="flex items-center gap-2">
                <input aria-label="Smallest seat width in centimetres" type="number" inputMode="decimal" min={20} max={80} step="0.5" placeholder="From" value={minWidth} onChange={(e) => setMinWidth(e.target.value)} className={INPUT} />
                <span className="text-[var(--color-ink-soft)]" aria-hidden="true">–</span>
                <input aria-label="Largest seat width in centimetres" type="number" inputMode="decimal" min={20} max={80} step="0.5" placeholder="To" value={maxWidth} onChange={(e) => setMaxWidth(e.target.value)} className={INPUT} />
              </div>
            </fieldset>
            <div>
              <label htmlFor="fa-camber" className="mb-1 block text-xs text-[var(--color-ink-soft)]">Camber angle (°, optional)</label>
              <input id="fa-camber" type="number" inputMode="decimal" min={0} max={30} step="0.5" placeholder="e.g. 18" value={camber} onChange={(e) => setCamber(e.target.value)} className={INPUT} />
              <p className="mt-1 text-xs text-[var(--color-ink-soft)]">Matches listings within 1.5° of this.</p>
            </div>
            {error && <p role="alert" className="text-sm text-[var(--color-brand-dark)]">{error}</p>}
            <button
              type="submit"
              disabled={saving}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-[var(--color-brand-dark)] px-4 py-2.5 text-sm font-medium text-white hover:bg-[var(--color-brand-darker)] disabled:opacity-60"
            >
              {saving && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
              Save alert
            </button>
          </form>
        )}
      </div>
    </div>,
    document.body,
  );
}
