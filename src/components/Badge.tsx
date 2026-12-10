import type { Signal } from '../domain/signal';
import type { MediaType } from '../domain/types';
import { useI18n } from '../i18n/useI18n';

interface Props {
  signal: Signal;
  mediaType: MediaType;
  /** A sentence for the hero; posters only have room for a word. */
  long?: boolean;
}

/** New, soon or premiere, always in the same colour. */
export function Badge({ signal, mediaType, long }: Props) {
  const { signalLabel, signalWord } = useI18n();
  return (
    <span className={`badge tone-${signal.kind} ${long ? 'long' : ''}`}>
      {signal.kind === 'new' ? <span className="badge-dot" aria-hidden /> : null}
      {long ? signalLabel(signal, mediaType) : signalWord(signal)}
    </span>
  );
}
