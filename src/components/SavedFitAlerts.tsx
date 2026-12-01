import { useEffect, useState } from 'react';
import { Loader2, Ruler, X } from 'lucide-react';
import { fetchFitAlerts, deleteFitAlert, summarizeFitAlert, type FitAlert } from '@/lib/fitAlerts';
import { SPORTS } from '@/types';

const sportLabel = (id: string) => SPORTS.find((s) => s.id === id)?.label ?? id;

/** The buyer's fit alerts — created from Browse, emailed by prepareFitAlerts. */
export function SavedFitAlerts({ userId }: { userId: string }) {
  const [alerts, setAlerts] = useState<FitAlert[] | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);

  useEffect(() => {
    fetchFitAlerts(userId).then(setAlerts).catch(() => setAlerts([]));
  }, [userId]);

  async function handleRemove(id: string) {
    setRemovingId(id);
    try {
      await deleteFitAlert(id);
      setAlerts((prev) => prev?.filter((a) => a.id !== id) ?? null);
    } finally {
      setRemovingId(null);
    }
  }

  if (alerts === null) return <Loader2 className="mx-auto animate-spin text-[var(--color-ink-soft)]" />;
  if (alerts.length === 0) return null;

  return (
    <div className="mt-8">
      <h3 className="mb-3 flex items-center gap-1.5 text-sm font-medium text-[var(--color-ink-soft)]">
        <Ruler size={14} /> Fit alerts
      </h3>
      <div className="divide-y divide-[var(--color-line)] rounded-2xl border border-[var(--color-line)] bg-[var(--color-paper-raised)]">
        {alerts.map((alert) => (
          <div key={alert.id} className="flex items-center justify-between gap-3 p-3.5">
            <p className="text-sm">{summarizeFitAlert(alert, sportLabel)}</p>
            <button
              onClick={() => handleRemove(alert.id)}
              disabled={removingId === alert.id}
              aria-label="Remove fit alert"
              className="shrink-0 text-[var(--color-ink-soft)] hover:text-[var(--color-ink)] disabled:opacity-60"
            >
              {removingId === alert.id ? <Loader2 size={14} className="animate-spin" /> : <X size={14} />}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
