import { describe, expect, it, vi } from 'vitest';
import { finishTransitionsOnPress } from './viewTransitions';

function fakeDocument() {
  const skip = vi.fn();
  let finish: () => void = () => {};
  const transition = {
    skipTransition: skip,
    finished: new Promise<void>((resolve) => (finish = resolve)),
  } as unknown as ViewTransition;
  const doc = {
    startViewTransition: vi.fn(() => transition),
    defaultView: window,
  } as unknown as Document;
  return { doc, skip, finish: () => finish() };
}

describe('finishTransitionsOnPress', () => {
  it('ends a running page change when something is pressed', () => {
    const { doc, skip } = fakeDocument();
    finishTransitionsOnPress(doc);
    doc.startViewTransition(() => {});
    window.dispatchEvent(new Event('pointerdown'));
    expect(skip).toHaveBeenCalledTimes(1);
  });

  it('leaves finished ones alone', async () => {
    const { doc, skip, finish } = fakeDocument();
    finishTransitionsOnPress(doc);
    doc.startViewTransition(() => {});
    finish();
    await Promise.resolve();
    await Promise.resolve();
    window.dispatchEvent(new Event('pointerdown'));
    expect(skip).not.toHaveBeenCalled();
  });
});
