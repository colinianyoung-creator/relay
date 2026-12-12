import type { PartTypeId } from '@/lib/partsCatalog';

/** Simple line illustrations, one per part type. Decorative: the card text says what the part is. */
export function PartIcon({ type }: { type: PartTypeId }) {
  return (
    <div
      aria-hidden="true"
      className="flex h-28 items-center justify-center rounded-xl bg-[var(--color-brand-soft)] text-[var(--color-brand-dark)]"
    >
      <svg viewBox="0 0 96 96" className="h-20 w-20" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        {type === 'tyres' && (
          <>
            <circle cx="48" cy="48" r="38" />
            <circle cx="48" cy="48" r="28" />
            <circle cx="48" cy="48" r="5" />
            {[0, 60, 120, 180, 240, 300].map((a) => (
              <line key={a} x1="48" y1="48" x2={48 + 23 * Math.cos((a * Math.PI) / 180)} y2={48 + 23 * Math.sin((a * Math.PI) / 180)} strokeWidth="1.5" />
            ))}
            {[20, 80, 140, 200, 260, 320].map((a) => (
              <line key={a} x1={48 + 33 * Math.cos((a * Math.PI) / 180)} y1={48 + 33 * Math.sin((a * Math.PI) / 180)} x2={48 + 38 * Math.cos((a * Math.PI) / 180)} y2={48 + 38 * Math.sin((a * Math.PI) / 180)} strokeWidth="2" />
            ))}
          </>
        )}
        {type === 'tubes' && (
          <>
            <circle cx="46" cy="52" r="30" />
            <circle cx="46" cy="52" r="19" />
            <rect x="42" y="12" width="8" height="10" rx="2" />
            <line x1="46" y1="8" x2="46" y2="12" />
          </>
        )}
        {type === 'bearings' && (
          <>
            <circle cx="48" cy="48" r="36" />
            <circle cx="48" cy="48" r="14" />
            {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
              <circle key={a} cx={48 + 25 * Math.cos((a * Math.PI) / 180)} cy={48 + 25 * Math.sin((a * Math.PI) / 180)} r="4" />
            ))}
          </>
        )}
        {type === 'grip' && (
          <>
            <rect x="12" y="34" width="72" height="28" rx="14" />
            {[26, 38, 50, 62, 74].map((x) => (
              <line key={x} x1={x} y1="34" x2={x} y2="62" strokeWidth="2" />
            ))}
          </>
        )}
        {type === 'drivetrain' && (
          <>
            <circle cx="28" cy="48" r="16" />
            <circle cx="72" cy="48" r="9" />
            <circle cx="28" cy="48" r="4" />
            <circle cx="72" cy="48" r="3" />
            <line x1="28" y1="32" x2="72" y2="39" />
            <line x1="28" y1="64" x2="72" y2="57" />
          </>
        )}
      </svg>
    </div>
  );
}
