import { describe, expect, it } from 'vitest';
import { accentForTheme } from './accent';

describe('accentForTheme', () => {
  it('keeps light and dark accents independent', () => {
    expect(
      accentForTheme('light', { accent: 'sky', accentDark: 'violet', accentLight: 'teal' }),
    ).toBe('teal');
    expect(
      accentForTheme('dark', { accent: 'sky', accentDark: 'violet', accentLight: 'teal' }),
    ).toBe('violet');
  });

  it('falls back to the shared accent when a theme slot is empty', () => {
    expect(accentForTheme('light', { accent: 'indigo' })).toBe('indigo');
  });
});
