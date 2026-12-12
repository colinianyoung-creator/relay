import { useEffect } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';
import { SPORT_GUIDES, type SportGuide } from '@/lib/sportGuides';
import { VideoEmbed } from '@/components/VideoEmbed';

const CARD = 'rounded-2xl border border-[var(--color-line)] bg-[var(--color-paper-raised)] p-5';
const BUTTON = 'rounded-full bg-[var(--color-ink)] px-4 py-2 text-sm font-medium text-white hover:bg-black';

export function GetStarted() {
  const { sport } = useParams();
  const guide = SPORT_GUIDES.find((g) => g.id === sport);

  useEffect(() => {
    document.title = `${guide ? `Getting started in ${guide.name.toLowerCase()}` : 'Get started'} | Relay Adaptive`;
  }, [guide]);

  if (sport && !guide) return <Navigate to="/start" replace />;
  return guide ? <Guide guide={guide} /> : <Index />;
}

function Index() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
      <h1 className="text-3xl sm:text-4xl">Get started</h1>
      <p className="mt-3 max-w-2xl text-[var(--color-ink-soft)]">
        New to a sport? See how it works, what kit you need and where to try it, before you buy anything.
      </p>
      <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {SPORT_GUIDES.map((g) => (
          <li key={g.id} className="flex">
            <Link to={`/start/${g.id}`} className={`${CARD} w-full hover:border-[var(--color-ink)]`}>
              <h2 className="text-lg">{g.name}</h2>
              <p className="mt-2 text-sm text-[var(--color-ink-soft)]">{g.summary}</p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Guide({ guide }: { guide: SportGuide }) {
  return (
    <article className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
      <Link to="/start" className="text-sm underline text-[var(--color-ink-soft)]">All sports</Link>
      <h1 className="mt-3 text-3xl sm:text-4xl">{guide.name}</h1>
      <p className="mt-3 text-[var(--color-ink-soft)]">{guide.summary}</p>
      {/* Keyed so moving to another sport starts unplayed. */}
      {guide.video && <VideoEmbed key={guide.video.id} {...guide.video} />}

      <h2 className="mt-8 text-xl">What it is</h2>
      <p className="mt-2">{guide.what}</p>

      <h2 className="mt-8 text-xl">Who can play</h2>
      <p className="mt-2">{guide.who}</p>

      <h2 className="mt-8 text-xl">What you need to try it</h2>
      <ul className="mt-2 list-disc pl-5">
        {guide.toStart.map((t) => <li key={t}>{t}</li>)}
      </ul>

      <h2 className="mt-8 text-xl">If you carry on</h2>
      <dl className={`${CARD} mt-3 space-y-3`}>
        {guide.later.map((l) => (
          <div key={l.item}>
            <dt className="font-medium">{l.item}</dt>
            <dd className="text-sm text-[var(--color-ink-soft)]">{l.note}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-sm"><span className="font-medium">Getting the right fit: </span>{guide.fit}</p>

      <div className="mt-6 flex flex-wrap gap-3">
        <Link to={`/?sport=${guide.id}`} className={BUTTON}>See equipment on Relay</Link>
        {guide.parts && (
          <Link to={`/parts?sport=${guide.parts}`} className="rounded-full border border-[var(--color-line)] px-4 py-2 text-sm font-medium hover:border-[var(--color-ink)]">
            Parts and spares
          </Link>
        )}
      </div>

      <h2 className="mt-8 text-xl">Find somewhere to try it</h2>
      <ul className="mt-2 space-y-1">
        {guide.findClub.map((c) => (
          <li key={c.url}>
            <a href={c.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 underline">
              {c.label}
              <ExternalLink size={13} aria-hidden="true" />
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </li>
        ))}
      </ul>

      <p className="mt-8 border-t border-[var(--color-line)] pt-4 text-xs text-[var(--color-ink-soft)]">
        General information only. Prices are rough guides, and rules and eligibility can change, so check
        with a club or governing body.
      </p>
    </article>
  );
}
