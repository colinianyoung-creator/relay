import { useEffect, useState } from 'react';
import { Share, X } from 'lucide-react';

const VISITS_KEY = 'relay-visit-count';
const DISMISSED_KEY = 'relay-install-dismissed-at';
const SESSION_KEY = 'relay-visit-counted';
const SNOOZE_DAYS = 30;
// Wait until someone has come back at least once, so we never ask on a first look.
const MIN_VISITS = 2;

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function safeGet(store: Storage, key: string): string | null {
  try {
    return store.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(store: Storage, key: string, value: string) {
  try {
    store.setItem(key, value);
  } catch {
    // Blocked storage — the prompt just can't remember its state.
  }
}

function isInstalled(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIosSafariLike(): boolean {
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua);
  // Social apps' built-in browsers can't add to the home screen.
  const inApp = /FBAN|FBAV|Instagram|Line\/|Twitter|LinkedIn/.test(ua);
  return ios && !inApp;
}

/** Counts a visit once per browser session and reports whether this person has been here before. */
function countVisit(): number {
  if (safeGet(sessionStorage, SESSION_KEY) !== '1') {
    const next = (Number(safeGet(localStorage, VISITS_KEY)) || 0) + 1;
    safeSet(localStorage, VISITS_KEY, String(next));
    safeSet(sessionStorage, SESSION_KEY, '1');
    return next;
  }
  return Number(safeGet(localStorage, VISITS_KEY)) || 0;
}

function recentlyDismissed(): boolean {
  const at = Number(safeGet(localStorage, DISMISSED_KEY));
  return !!at && Date.now() - at < SNOOZE_DAYS * 24 * 60 * 60 * 1000;
}

/**
 * Small prompt, phones only, to add Relay to the home screen. Android/Chrome
 * uses the real install event; iPhone has no such event, so it shows the
 * Share → Add to Home Screen steps. Appears from the second visit, never when
 * already installed, and stays away for 30 days after being dismissed.
 */
export function InstallPrompt() {
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [eligible, setEligible] = useState(false);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    if (isInstalled() || recentlyDismissed()) return;
    setEligible(countVisit() >= MIN_VISITS);

    function onBeforeInstall(e: Event) {
      e.preventDefault();
      setInstallEvent(e as BeforeInstallPromptEvent);
    }
    function onInstalled() {
      setHidden(true);
    }
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  function dismiss() {
    safeSet(localStorage, DISMISSED_KEY, String(Date.now()));
    setHidden(true);
  }

  async function install() {
    if (!installEvent) return;
    await installEvent.prompt();
    const { outcome } = await installEvent.userChoice;
    if (outcome === 'dismissed') safeSet(localStorage, DISMISSED_KEY, String(Date.now()));
    setHidden(true);
  }

  const ios = isIosSafariLike();
  if (!eligible || hidden || (!installEvent && !ios)) return null;

  return (
    <div
      role="region"
      aria-label="Install Relay"
      className="fixed inset-x-3 bottom-3 z-40 rounded-2xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-4 shadow-xl sm:hidden"
      style={{ marginBottom: 'env(safe-area-inset-bottom)' }}
    >
      <button
        type="button"
        onClick={dismiss}
        aria-label="Not now"
        className="absolute right-2 top-2 rounded-full p-1.5 text-[var(--color-ink-soft)] hover:bg-[var(--color-line)]/50"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
      <p className="pr-8 text-sm font-medium text-[var(--color-ink)]">Keep Relay on your home screen</p>
      {installEvent ? (
        <>
          <p className="mt-1 text-sm text-[var(--color-ink-soft)]">
            Opens like an app, with no app store needed.
          </p>
          <button
            type="button"
            onClick={install}
            className="mt-3 rounded-full bg-[var(--color-ink)] px-4 py-2 text-sm font-medium text-white hover:bg-black"
          >
            Install Relay
          </button>
        </>
      ) : (
        <p className="mt-1 text-sm text-[var(--color-ink-soft)]">
          Tap <Share className="mx-0.5 inline h-4 w-4 align-text-bottom" aria-hidden="true" />
          <span className="font-medium"> Share</span>, then{' '}
          <span className="font-medium">Add to Home Screen</span>. It opens like an app, with no app store needed.
        </p>
      )}
    </div>
  );
}
