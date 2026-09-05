import { describe, expect, it } from 'vitest';
import {
  canonicalizeWatchProvider,
  itemHasWatchProvider,
  pickWatchProviderNames,
  regionFromLocale,
} from './watchProviders';

describe('regionFromLocale', () => {
  it('reads the region suffix from a BCP-47 locale', () => {
    expect(regionFromLocale('en-US')).toBe('US');
    expect(regionFromLocale('es_MX')).toBe('MX');
    expect(regionFromLocale('fr')).toBe('US');
    expect(regionFromLocale(undefined)).toBe('US');
  });
});

describe('pickWatchProviderNames', () => {
  const payload = {
    results: {
      US: {
        flatrate: [{ provider_name: 'Netflix' }, { provider_name: 'Max' }],
        rent: [{ provider_name: 'Amazon Video' }],
        buy: [{ provider_name: 'Apple TV' }],
      },
      ES: {
        flatrate: [{ provider_name: 'Disney Plus' }],
      },
    },
  };

  it('prefers flatrate names for the requested region', () => {
    expect(pickWatchProviderNames(payload, 'ES')).toEqual(['Disney+']);
  });

  it('falls back to US, then the first region, and de-duplicates', () => {
    expect(pickWatchProviderNames(payload, 'DE')).toEqual([
      'Netflix',
      'Max',
      'Prime Video',
      'Apple TV',
    ]);
    expect(pickWatchProviderNames({ results: {} }, 'US')).toEqual([]);
    expect(pickWatchProviderNames(undefined, 'US')).toEqual([]);
  });
});

describe('canonicalizeWatchProvider', () => {
  it('groups Apple, Prime, and Max channel variants', () => {
    expect(canonicalizeWatchProvider('Apple TV Plus')).toBe('Apple TV');
    expect(canonicalizeWatchProvider('Apple TV+')).toBe('Apple TV');
    expect(canonicalizeWatchProvider('Amazon Prime Video')).toBe('Prime Video');
    expect(canonicalizeWatchProvider('HBO Max Amazon Channel')).toBe('Max');
    expect(itemHasWatchProvider(['HBO Max Amazon Channel'], 'Max')).toBe(true);
  });
});
