import { useCallback, useState } from 'react';
import { useLocation } from 'react-router-dom';

/** By visit: going back finds the same one, opening the page again starts a new one. */
const kept = new Map<string, unknown>();

/** State that is still there when the user comes back to the page. */
export function useKeptState<T>(name: string, initial: T): [T, (value: T) => void] {
  const { key } = useLocation();
  // The visit this state was born in: the location changes before the page leaves.
  const [id] = useState(`${key}:${name}`);
  const [value, setValue] = useState<T>(() => (kept.has(id) ? (kept.get(id) as T) : initial));
  const set = useCallback(
    (next: T) => {
      kept.set(id, next);
      setValue(next);
    },
    [id],
  );
  return [value, set];
}
