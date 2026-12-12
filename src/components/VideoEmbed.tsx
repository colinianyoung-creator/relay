import { useState } from 'react';
import { Play } from 'lucide-react';

/**
 * A YouTube video that loads nothing from YouTube until someone presses play,
 * so there's deliberately no YouTube thumbnail either.
 */
export function VideoEmbed({ id, title, by }: { id: string; title: string; by: string }) {
  const [playing, setPlaying] = useState(false);
  return (
    <figure className="mt-6">
      <div className="aspect-video overflow-hidden rounded-2xl bg-[var(--color-ink)]">
        {playing ? (
          <iframe
            className="h-full w-full"
            src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&cc_load_policy=1&rel=0`}
            title={title}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
        ) : (
          <button
            type="button"
            onClick={() => setPlaying(true)}
            className="flex h-full w-full flex-col items-center justify-center gap-3 px-6 text-center text-white"
          >
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[var(--color-brand-dark)]">
              <Play size={24} aria-hidden="true" />
            </span>
            <span className="font-medium">Play video: {title}</span>
            <span className="text-xs text-white/70">Plays from YouTube, which may then collect data</span>
          </button>
        )}
      </div>
      <figcaption className="mt-2 text-xs text-[var(--color-ink-soft)]">
        Video by {by}.{' '}
        <a href={`https://www.youtube.com/watch?v=${id}`} target="_blank" rel="noopener noreferrer" className="underline">
          Watch on YouTube
        </a>
      </figcaption>
    </figure>
  );
}
