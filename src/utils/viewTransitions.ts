/**
 * Pages change with a short animation. While it runs, Firefox cannot press the parts that
 * move (the back button is one), so going back at once did nothing. Pressing anything ends the
 * animation, and the click goes to what is under the pointer once it has ended.
 */
export function finishTransitionsOnPress(doc: Document = document): void {
  const start = doc.startViewTransition?.bind(doc);
  const win = doc.defaultView;
  if (!start || !win) return;
  let running: ViewTransition | undefined;
  let pressed: { x: number; y: number } | undefined;

  doc.startViewTransition = ((...args: Parameters<typeof start>) => {
    const transition = start(...args);
    running = transition;
    void transition.finished.finally(() => {
      if (running === transition) running = undefined;
    });
    return transition;
  }) as typeof doc.startViewTransition;

  win.addEventListener(
    'pointerdown',
    (event) => {
      if (!running) return;
      running.skipTransition();
      running = undefined;
      pressed = { x: event.clientX, y: event.clientY };
    },
    { capture: true },
  );

  win.addEventListener(
    'click',
    (event) => {
      if (!pressed) return;
      const { x, y } = pressed;
      pressed = undefined;
      const meant = doc
        .elementFromPoint?.(x, y)
        ?.closest<HTMLElement>('a, button, summary, label, [role="button"]');
      if (!meant || meant.contains(event.target as Node)) return;
      event.preventDefault();
      event.stopPropagation();
      meant.click();
    },
    { capture: true },
  );
}
