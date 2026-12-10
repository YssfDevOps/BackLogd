import { describe, expect, it } from 'vitest';
import {
  canonicalizeWatchProvider,
  pickWatchProviders,
  platformShelves,
  regionFromLocale,
} from './watchProviders';

describe('canonicalizeWatchProvider', () => {
  it.each([
    ['Netflix Standard with Ads', 'Netflix'],
    ['Amazon Prime Video', 'Prime Video'],
    ['Amazon Prime Video with Ads', 'Prime Video'],
    ['Crunchyroll Amazon Channel', 'Crunchyroll'],
    ['HBO Max', 'Max'],
    ['HBO Max Amazon Channel', 'Max'],
    ['Apple TV Plus', 'Apple TV'],
    ['Movistar Plus+ Ficción Total', 'Movistar Plus+'],
    ['Disney Plus', 'Disney+'],
    ['Filmin', 'Filmin'],
  ])('%s is %s', (raw, name) => expect(canonicalizeWatchProvider(raw)).toBe(name));
});

describe('pickWatchProviders', () => {
  const payload = {
    results: {
      ES: {
        flatrate: [
          { provider_name: 'Netflix Standard with Ads', logo_path: '/ads.jpg' },
          { provider_name: 'Netflix', logo_path: '/n.jpg' },
        ],
        rent: [{ provider_name: 'Rakuten TV' }],
      },
      US: { flatrate: [{ provider_name: 'Hulu' }] },
    },
  };

  it('keeps one entry per service, with its own logo, and no rental shops', () => {
    expect(pickWatchProviders(payload, 'es')).toEqual([{ name: 'Netflix', logoPath: '/n.jpg' }]);
  });

  it('does not pretend another country’s services are available here', () => {
    expect(pickWatchProviders(payload, 'FR')).toEqual([]);
  });
});

describe('platformShelves', () => {
  it('puts shows and movies of one service together', () => {
    const shelves = platformShelves([
      { id: 'show', metadata: { watchProviders: ['Netflix', 'Netflix Standard with Ads'] } },
      { id: 'movie', metadata: { watchProviders: ['Netflix'] } },
      { id: 'other', metadata: { watchProviders: ['Max'] } },
    ]);
    expect(shelves.map((s) => [s.name, s.items.map((i) => i.id)])).toEqual([
      ['Netflix', ['show', 'movie']],
      ['Max', ['other']],
    ]);
  });
});

describe('regionFromLocale', () => {
  it('reads the region from the locale', () => {
    expect(regionFromLocale('en-GB')).toBe('GB');
    expect(regionFromLocale('es')).toBe('ES');
    expect(regionFromLocale(undefined)).toBe('US');
  });
});
