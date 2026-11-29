// Error monitoring (Sentry) and page-view analytics (Vercel Web Analytics).
//
// Both are deliberately minimal for privacy:
//  - Sentry only runs in production builds and only when VITE_SENTRY_DSN is
//    set. No session replay, no performance tracing, no breadcrumbs (they
//    record request URLs, which can contain search terms or emails), no user
//    identity, no IP, and query strings are stripped from the page address.
//  - Vercel Web Analytics is cookieless, stores nothing on the device, and
//    counts page views and referrers only. Signed-in, checkout and admin
//    pages are never counted, and query strings and fragments are removed.

import { inject } from '@vercel/analytics';

const DSN = import.meta.env.VITE_SENTRY_DSN as string | undefined;
const ENABLED = import.meta.env.PROD && !!DSN;

// Pages that are private to a signed-in person or carry one-time tokens.
const UNTRACKED_PATHS = ['/account', '/admin', '/checkout', '/purchase', '/scan', '/sell', '/auth'];

function stripQuery(url: string): string {
  return url.split(/[?#]/)[0];
}

type SentryModule = typeof import('@sentry/browser');
let sentryPromise: Promise<SentryModule> | null = null;

function loadSentry(): Promise<SentryModule> {
  // Loaded after the app starts so it never delays first paint.
  sentryPromise ??= import('@sentry/browser');
  return sentryPromise;
}

export function initMonitoring() {
  if (import.meta.env.PROD) {
    inject({
      beforeSend(event) {
        const path = new URL(event.url, window.location.origin).pathname;
        if (UNTRACKED_PATHS.some((p) => path === p || path.startsWith(`${p}/`))) return null;
        return { ...event, url: stripQuery(event.url) };
      },
    });
  }

  if (!ENABLED) return;
  loadSentry().then((Sentry) => {
    Sentry.init({
      dsn: DSN,
      environment: 'production',
      tracesSampleRate: 0,
      beforeBreadcrumb: () => null,
      denyUrls: [/extensions\//i, /^chrome-extension:/i, /^moz-extension:/i, /^safari-extension:/i],
      ignoreErrors: [
        // Browser noise that isn't a bug in Relay.
        'ResizeObserver loop',
        'Non-Error promise rejection captured',
        // Dropped connections on phones; the app already shows its own message.
        'Failed to fetch',
        'Load failed',
        'NetworkError',
        // Service worker registration on unsupported or private browsers.
        'Failed to register a ServiceWorker',
      ],
      beforeSend(event) {
        delete event.user;
        if (event.request) {
          if (event.request.url) event.request.url = stripQuery(event.request.url);
          delete event.request.cookies;
          delete event.request.headers;
          delete event.request.query_string;
        }
        return event;
      },
    });
  });
}

/** Report a handled error (for example one caught by the error boundary). */
export function reportError(error: unknown, context?: Record<string, string>) {
  if (!ENABLED) {
    console.error(error);
    return;
  }
  loadSentry().then((Sentry) => Sentry.captureException(error, { extra: context }));
}
