import { Component, type ErrorInfo, type ReactNode } from 'react';
import { FeedbackContext } from '@/lib/feedbackContext';
import { reportError } from '@/lib/monitoring';

interface State {
  failed: boolean;
}

/** Catches a crash while rendering any page, reports it, and shows a way back instead of a blank screen. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    reportError(error, { componentStack: info.componentStack ?? '' });
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="mx-auto flex min-h-screen max-w-xl flex-col justify-center px-4 py-16 sm:px-6">
        <p className="mb-3 text-sm font-medium uppercase tracking-[0.14em] text-[var(--color-brand)]">
          Something went wrong
        </p>
        <h1 className="text-4xl">Sorry, that page broke.</h1>
        <p className="mt-4 text-[15px] leading-relaxed text-[var(--color-ink-soft)]">
          It's been reported to us automatically. Reloading usually fixes it. If it keeps
          happening, please tell us what you were doing.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-full bg-[var(--color-ink)] px-5 py-2.5 text-sm font-medium text-white hover:bg-black"
          >
            Reload the page
          </button>
          <a
            href="/"
            className="rounded-full border border-[var(--color-line)] px-5 py-2.5 text-sm font-medium text-[var(--color-ink)] hover:bg-[var(--color-line)]/50"
          >
            Back to Browse
          </a>
          <FeedbackContext.Consumer>
            {({ openFeedback }) => (
              <button
                type="button"
                onClick={openFeedback}
                className="rounded-full border border-[var(--color-line)] px-5 py-2.5 text-sm font-medium text-[var(--color-ink)] hover:bg-[var(--color-line)]/50"
              >
                Tell us what happened
              </button>
            )}
          </FeedbackContext.Consumer>
        </div>
      </div>
    );
  }
}
