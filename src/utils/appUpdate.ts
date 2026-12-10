const CHECK_MS = 60 * 60 * 1000;

/** Reloading now would interrupt something. */
function isBusy(): boolean {
  return Boolean(
    document.querySelector('dialog[open]') ||
    document.activeElement?.matches('input, textarea, select'),
  );
}

/**
 * Keeps the app on its latest version. The service worker answers with the copy
 * it has, so without this a new version would only show on the second reload.
 */
export function keepUpToDate(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const { serviceWorker } = navigator;
  // On the very first visit the worker also takes control, but nothing is old.
  let controlled = Boolean(serviceWorker.controller);
  let waiting = false;

  serviceWorker.addEventListener('controllerchange', () => {
    if (!controlled) {
      controlled = true;
      return;
    }
    if (isBusy()) waiting = true;
    else window.location.reload();
  });

  const base = import.meta.env.BASE_URL;
  window.addEventListener('load', () => {
    serviceWorker
      .register(`${base}sw.js`, { scope: base })
      .then((registration) => {
        const check = () => void registration.update().catch(() => undefined);
        window.setInterval(check, CHECK_MS);
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') check();
          // Out of sight, and the notes had time to save.
          else if (waiting) window.setTimeout(() => window.location.reload(), 1000);
        });
      })
      .catch(() => {
        // Private windows may refuse it: the app works, just not offline.
      });
  });
}
