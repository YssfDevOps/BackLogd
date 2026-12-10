import { useState } from 'react';
import { useI18n } from '../i18n/useI18n';

const STAR =
  'M12 2.6l2.9 5.9 6.5.95-4.7 4.58 1.1 6.47L12 17.44 6.2 20.5l1.1-6.47L2.6 9.45l6.5-.95z';

interface Props {
  /** 0–10; one star is two points. */
  value: number | undefined;
  onChange: (value: number | undefined) => void;
}

/** Five stars with halves. Stored as 0–10 like always. */
export function StarRating({ value, onChange }: Props) {
  const { t, lang } = useI18n();
  const [hover, setHover] = useState<number>();
  const shown = hover ?? value ?? 0;
  return (
    <div className="stars" role="radiogroup" aria-label={t('yourRating')}>
      <div className="stars-row" onMouseLeave={() => setHover(undefined)}>
        {[1, 2, 3, 4, 5].map((star) => {
          const fill = Math.min(1, Math.max(0, shown / 2 - (star - 1)));
          return (
            <span key={star} className="star">
              <svg viewBox="0 0 24 24" aria-hidden>
                <path className="star-empty" d={STAR} />
                <path
                  className="star-full"
                  d={STAR}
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
                  onClick={() => onChange(points)}
                />
              ))}
            </span>
          );
        })}
      </div>
      {value ? (
        <button type="button" className="text-link" onClick={() => onChange(undefined)}>
          {t('clearRating')}
        </button>
      ) : null}
    </div>
  );
}
