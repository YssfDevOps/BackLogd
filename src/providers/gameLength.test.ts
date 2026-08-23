import { afterEach, describe, expect, it, vi } from 'vitest';
import { IgdbProxyGameLengthProvider } from './gameLength';
import { ProviderError } from './types';

function stubFetch(impl: () => Partial<Response> & { json: () => Promise<unknown> }) {
  const fn = vi.fn(async (_url: RequestInfo | URL) => impl() as Response);
  vi.stubGlobal('fetch', fn);
  return fn;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('IgdbProxyGameLengthProvider', () => {
  it('is inactive when no proxy URL is configured', async () => {
    const provider = new IgdbProxyGameLengthProvider(undefined);
    expect(provider.isConfigured()).toBe(false);
    expect(await provider.getEstimate('Hades')).toBeNull();
  });

  it('resolves a relative proxy URL and maps the response to an estimate', async () => {
    const fetchFn = stubFetch(() => ({
      ok: true,
      status: 200,
      json: async () => ({
        fastSeconds: 64800,
        normalSeconds: 97200,
        completionistSeconds: 165600,
        sampleCount: 1200,
      }),
    }));

    const provider = new IgdbProxyGameLengthProvider('/api/igdb/time-to-beat');
    const est = await provider.getEstimate('Hades');

    expect(est).not.toBeNull();
    expect(est?.provider).toBe('igdb');
    expect(est?.fastEstimateSeconds).toBe(64800);
    expect(est?.normalEstimateSeconds).toBe(97200);
    expect(est?.completionistEstimateSeconds).toBe(165600);
    expect(est?.sampleCount).toBe(1200);
    // The relative URL was resolved against an origin and carries the title.
    const calledUrl = String(fetchFn.mock.calls[0][0]);
    expect(calledUrl).toContain('/api/igdb/time-to-beat');
    expect(calledUrl).toContain('title=Hades');
  });

  it('returns null when the proxy has no data for the title', async () => {
    stubFetch(() => ({ ok: true, status: 200, json: async () => ({}) }));
    const provider = new IgdbProxyGameLengthProvider('/api/igdb/time-to-beat');
    expect(await provider.getEstimate('Obscure Unreleased Game')).toBeNull();
  });

  it('throws a ProviderError when the proxy responds with an error status', async () => {
    stubFetch(() => ({ ok: false, status: 501, json: async () => ({ error: 'not configured' }) }));
    const provider = new IgdbProxyGameLengthProvider('/api/igdb/time-to-beat');
    await expect(provider.getEstimate('Hades')).rejects.toBeInstanceOf(ProviderError);
  });
});
