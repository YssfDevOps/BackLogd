import { useEffect } from 'react';
import { liveQuery } from 'dexie';
import { useLiveQuery } from 'dexie-react-hooks';
import { libraryRepository } from '../db/repository';
import { hasLocalChanges, syncNow } from '../services/sync';

/** Long enough to tick off a few episodes in a row and send them together. */
const SETTLE_MS = 2500;
/** How often an open page looks for changes from other devices. */
const LOOK_MS = 2 * 60 * 1000;
/** Coming back to the tab over and over should not ask every time. */
const PAUSE_MS = 10 * 1000;

/** The connection with the shared copy: `null` when there is none. */
export function useSyncLink() {
  return useLiveQuery(async () => (await libraryRepository.getSync()) ?? null, []);
}

/** Keeps this device and the shared copy the same while the app is open. */
export function useAutoSync(): void {
  const connected = Boolean(useSyncLink());

  useEffect(() => {
    if (!connected) return undefined;
    let lastLook = 0;
    let timer = 0;
    const sync = () => {
      if (!navigator.onLine) return;
      lastLook = Date.now();
      syncNow().catch(() => {
        // Settings says what is wrong; the library works the same without it.
      });
    };
    const look = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastLook > PAUSE_MS) sync();
    };
    const send = () => {
      window.clearTimeout(timer);
      void hasLocalChanges().then((changed) => changed && sync());
    };
    const onVisibility = () => (document.visibilityState === 'hidden' ? send() : look());

    const changes = liveQuery(() =>
      Promise.all([libraryRepository.all(), libraryRepository.getMarks()]),
    ).subscribe(() => {
      window.clearTimeout(timer);
      timer = window.setTimeout(send, SETTLE_MS);
    });
    const interval = window.setInterval(look, LOOK_MS);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', look);
    window.addEventListener('online', sync);
    look();
    return () => {
      changes.unsubscribe();
      window.clearTimeout(timer);
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', look);
      window.removeEventListener('online', sync);
    };
  }, [connected]);
}
