import { Link } from 'react-router-dom';

// The wording sellers confirm when they list. Changing it? Bump
// LEGAL_DECLARATION_VERSION in src/lib/consent.ts so each listing records
// which version the seller saw.
export const LEGAL_DECLARATION_LABEL =
  'I confirm that I (or my club) am the sole legal owner of this equipment (it is not NHS, local council, Motability or other leased property, or loaned charity property), it has not been structurally re-welded or remanufactured, it is not a prescription-only clinical device, and it is not a powered wheelchair or mobility scooter.';

/**
 * Mandatory, unticked-by-default declaration shown directly above a listing's
 * publish button. The form must also check `checked` before submitting: the
 * `required` attribute stops the browser submitting, and the database refuses
 * a new listing without it as a backstop.
 */
export function LegalDeclaration({
  checked,
  onChange,
  error,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  error?: string | null;
}) {
  return (
    <div>
      <label className="flex items-start gap-2.5 rounded-xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-3.5 text-sm text-[var(--color-ink)]">
        <input
          type="checkbox"
          required
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          aria-describedby="legal-declaration-help"
          className="mt-0.5 h-4 w-4 shrink-0 rounded border-[var(--color-line)]"
        />
        <span>{LEGAL_DECLARATION_LABEL}</span>
      </label>
      <p id="legal-declaration-help" className="mt-2 text-xs text-[var(--color-ink-soft)]">
        See the{' '}
        <Link to="/faq#prohibited" className="underline hover:text-[var(--color-ink)]">
          prohibited items policy
        </Link>
        . Relay records when you confirm this.
      </p>
      {error && (
        <p role="alert" className="mt-2 text-xs text-[var(--color-brand-dark)]">
          {error}
        </p>
      )}
    </div>
  );
}
