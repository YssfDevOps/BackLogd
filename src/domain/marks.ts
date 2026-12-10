import type { MediaType } from './types';

/**
 * What the user has said about titles that are not in the library: seen long
 * ago, or not interesting. Only Discover uses it, never the statistics.
 */
export interface Mark {
  state: 'seen' | 'hidden' | 'none';
  at: string;
}

/** By `markKey`, or by collection id for a whole saga. */
export type Marks = Record<string, Mark>;

export function markKey(title: { mediaType: MediaType; providerId?: string }): string {
  return `${title.mediaType}-${title.providerId}`;
}

/** The last word on each title wins. Undone marks stay as `none`, or they would come back. */
export function mergeMarks(a: Marks, b: Marks): Marks {
  const out: Marks = { ...a };
  for (const [key, mark] of Object.entries(b)) {
    if (!out[key] || mark.at > out[key].at) out[key] = mark;
  }
  return out;
}
