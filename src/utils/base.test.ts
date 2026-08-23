import { describe, expect, it } from 'vitest';
import { routerBasename } from './base';

describe('routerBasename', () => {
  it('maps Vite BASE_URL values to a React Router basename', () => {
    expect(routerBasename('/')).toBe('/');
    expect(routerBasename('/BackLogd/')).toBe('/BackLogd');
    expect(routerBasename('/BackLogd')).toBe('/BackLogd');
  });
});
