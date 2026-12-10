import { useState, type CSSProperties } from 'react';
import { useI18n } from '../i18n/useI18n';
import { STAR_PATH } from './icons';

interface Props {
  /** 0–10; one star is two points. */
  value: number | undefined;
  onChange: (value: number | undefined) => void;
}

/** Five stars with halves. Stored as 0–10 like always. */
export function StarRating({ value, onChange }: Props) {
  const { t, lang } = useI18n();
  const [hover, setHover] = useState<number>();
  const [given, setGiven] = useState(0);
  const shown = hover ?? value ?? 0;
  return (
    <div className="stars" role="radiogroup" aria-label={t('yourRating')}>
      <div className="stars-row" onMouseLeave={() => setHover(undefined)}>
        {[1, 2, 3, 4, 5].map((star) => {
          const fill = Math.min(1, Math.max(0, shown / 2 - (star - 1)));
          return (
            <span key={star} className="star" style={{ '--i': star } as CSSProperties}>
              <svg
                // A new key restarts the bounce; the buttons must survive to keep the focus.
                key={given}
                className={given && fill > 0 ? 'pop' : undefined}
                viewBox="0 0 24 24"
                aria-hidden
              >
                <path className="star-empty" d={STAR_PATH} />
                <path
                  className="star-full"
                  d={STAR_PATH}
                  style={{ clipPath: `inset(0 ${(1 - fill) * 100}% 0 0)` }}
                />
              </svg>
              {[star * 2 - 1, star * 2].map((points) => (
                <button
                  key={points}
                  type="button"
                  role="radio"
                  aria-checked={value === points}
                  aria-label={t('rateStars', { n: (points / 2).toLocaleString(lang) })}
                  onMouseEnter={() => setHover(points)}
                  onClick={() => {
                    setGiven((n) => n + 1);
                    onChange(points);
                  }}
                />
              ))}
            </span>
          );
        })}
      </div>
      {value ? (
        <strong className="stars-value" aria-hidden>
          {(value / 2).toLocaleString(lang)}
        </strong>
      ) : null}
      {value ? (
        <button type="button" className="text-link" onClick={() => onChange(undefined)}>
          {t('clearRating')}
        </button>
      ) : null}
    </div>
  );
}
