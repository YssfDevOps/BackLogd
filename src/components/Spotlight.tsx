import { useRef, useState, type TouchEvent } from 'react';
import { Link } from 'react-router-dom';
import { nextToWatch, progressPercent } from '../domain/episodes';
import { signalOf } from '../domain/signal';
import type { LibraryItem } from '../domain/types';
import { prefersReducedMotion, useParallax } from '../hooks/useMotion';
import { useKeptState } from '../hooks/useKeptState';
import { useTitleActions } from '../hooks/useTitleActions';
import { useI18n } from '../i18n/useI18n';
import { Ambient } from './Ambient';
import { Badge } from './Badge';
import { CheckIcon, ChevronLeftIcon, ChevronRightIcon } from './icons';
import { largeImage, situationLine } from './summary';

const SWIPE_PX = 48;

/** The few titles that matter today, one at a time, on their own artwork. */
export function Spotlight({ items }: { items: LibraryItem[] }) {
  const f = useI18n();
  const { t } = f;
  const { advance } = useTitleActions();
  const ref = useParallax();
  const [shownId, setShownId] = useKeptState('spotlight', items[0]?.localId);
  const [held, setHeld] = useState(false);
  const [still] = useState(prefersReducedMotion);
  const touchX = useRef(0);
  // Only the slides already shown and the next one get their large artwork: a home page
  // with seven titles must not download seven backdrops before the first one appears.
  const [visited] = useState(() => new Set<string>());

  // Followed by id: marking an episode reorders the list but must not change the slide.
  const index = Math.max(
    0,
    items.findIndex((i) => i.localId === shownId),
  );
  const item = items[index];
  if (!item) return null;
  visited.add(item.localId);
  visited.add(items[(index + 1) % items.length].localId);
  const show = (to: number) => setShownId(items[(to + items.length) % items.length].localId);

  const next = item.mediaType === 'tv' ? nextToWatch(item) : undefined;
  const signal = signalOf(item);
  const ready = item.mediaType === 'tv' ? Boolean(next) : signal?.kind !== 'premiere';
  const percent = next && item.progress ? progressPercent(item) : undefined;
  const line = situationLine(item, f);

  const onTouchEnd = (e: TouchEvent) => {
    const dx = e.changedTouches[0].clientX - touchX.current;
    if (Math.abs(dx) > SWIPE_PX) show(index + (dx < 0 ? 1 : -1));
  };

  return (
    <>
      <Ambient src={item.metadata.backdropUrl ?? item.metadata.posterUrl} />
      <section
        ref={ref}
        className="hero spotlight"
        aria-label={t('homeNow')}
        onMouseEnter={() => setHeld(true)}
        onMouseLeave={() => setHeld(false)}
        onFocus={() => setHeld(true)}
        onBlur={() => setHeld(false)}
        onTouchStart={(e) => {
          touchX.current = e.touches[0].clientX;
        }}
        onTouchEnd={onTouchEnd}
      >
        <div className="hero-art">
          {items.map((each, i) => {
            const image = each.metadata.backdropUrl ?? each.metadata.posterUrl;
            return image && visited.has(each.localId) ? (
              <img
                key={each.localId}
                className={i === index ? 'on' : ''}
                fetchPriority={i === index ? 'high' : 'low'}
                src={largeImage(image)}
                alt=""
                draggable={false}
              />
            ) : null;
          })}
        </div>
        <div className="hero-copy entering" key={item.localId}>
          {signal ? (
            <Badge signal={signal} mediaType={item.mediaType} long />
          ) : (
            <span className="badge long tone-watching">{f.status('watching', item.mediaType)}</span>
          )}
          <h1>
            <Link to={`/title/${item.localId}`} viewTransition>
              {item.metadata.title}
            </Link>
          </h1>
          {line ? <p className="hero-line">{line}</p> : null}
          {percent !== undefined ? (
            <span className="bar" aria-hidden>
              <span style={{ width: `${percent}%` }} />
            </span>
          ) : null}
          <div className="button-row">
            {ready ? (
              <button type="button" className="button primary" onClick={() => void advance(item)}>
                <CheckIcon />
                {next ? t('markEpisode', { code: f.code(item, next) }) : t('markWatched')}
              </button>
            ) : null}
            <Link
              to={`/title/${item.localId}`}
              viewTransition
              className={`button ${ready ? '' : 'primary'}`}
            >
              {t('details')}
            </Link>
          </div>
        </div>
        {items.length > 1 ? (
          <div className="spotlight-nav">
            <button
              type="button"
              className="spotlight-arrow"
              aria-label={t('slidePrev')}
              onClick={() => show(index - 1)}
            >
              <ChevronLeftIcon />
            </button>
            {items.map((each, i) => (
              <button
                key={each.localId}
                type="button"
                className={`spotlight-dot ${i === index ? 'on' : ''}`}
                aria-label={each.metadata.title}
                aria-current={i === index}
                onClick={() => show(i)}
              >
                {/* The bar filling up is the timer: when it ends, the next one comes. */}
                <span>
                  {i === index ? (
                    <span
                      className={still ? 'spotlight-full' : 'spotlight-fill'}
                      style={{ animationPlayState: held ? 'paused' : 'running' }}
                      onAnimationEnd={() => show(index + 1)}
                    />
                  ) : null}
                </span>
              </button>
            ))}
            <button
              type="button"
              className="spotlight-arrow"
              aria-label={t('slideNext')}
              onClick={() => show(index + 1)}
            >
              <ChevronRightIcon />
            </button>
          </div>
        ) : null}
      </section>
    </>
  );
}
