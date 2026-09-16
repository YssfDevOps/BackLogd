import { afterEach, describe, expect, it, vi } from 'vitest';
import { RawgProvider } from './rawg';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('RawgProvider metadata mapping', () => {
  it('maps play mode, PC platforms, stores, and community status from details', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes('/game-series')) {
          return {
            ok: true,
            status: 200,
            json: async () => ({ results: [{ id: 28, name: 'Red Dead Redemption' }] }),
          } as Response;
        }
        return {
          ok: true,
          status: 200,
          json: async () => ({
            id: 28,
            name: 'Red Dead Redemption 2',
            released: '2018-10-26',
            website: 'https://www.rockstargames.com/reddeadredemption2',
            metacritic: 97,
            playtime: 69,
            esrb_rating: { name: 'Mature' },
            genres: [{ name: 'Action' }],
            tags: [{ name: 'Singleplayer' }, { name: 'Multiplayer' }],
            platforms: [{ platform: { name: 'PlayStation 4' } }, { platform: { name: 'PC' } }],
            developers: [{ name: 'Rockstar Games' }],
            publishers: [{ name: 'Rockstar Games' }],
            stores: [
              { url: 'https://store.steampowered.com/app/1174180', store: { name: 'Steam' } },
            ],
            added_by_status: { beaten: 40, owned: 40, playing: 10, dropped: 10 },
          }),
        } as Response;
      }),
    );

    const provider = new RawgProvider('test-key');
    const details = await provider.getDetails('28');

    expect(details.title).toBe('Red Dead Redemption 2');
    expect(details.suggestedPlayMode).toBe('mixed');
    expect(details.platforms).toContain('PC');
    expect(details.communityPlaytimeHours).toBe(69);
    expect(details.storeLinks).toEqual([
      { name: 'Steam', url: 'https://store.steampowered.com/app/1174180' },
    ]);
    expect(details.coverUrl).toContain('library_600x900.jpg');
    expect(details.posterUrl).toBe(details.coverUrl);
    expect(details.communityStatusCounts?.beaten).toBe(40);
    expect(details.developers).toEqual(['Rockstar Games']);
    expect(details.collectionId).toBe('rawg-series:28');
    expect(details.collectionName).toBe('Red Dead Redemption');
  });
});
