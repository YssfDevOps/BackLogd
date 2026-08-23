import type { GameLengthEstimate } from '../domain/types';
import { ProviderError, type GameLengthProvider } from './types';

interface ProxyResponse {
  fastSeconds?: number;
  normalSeconds?: number;
  completionistSeconds?: number;
  sampleCount?: number;
}

/**
 * Game completion-time provider backed by an optional user-owned serverless
 * proxy (e.g. a tiny Cloudflare Worker that talks to IGDB with the secret kept
 * server-side). The client only ever knows the proxy URL, never the IGDB
 * client secret. When no proxy is configured this provider is simply inactive
 * and the manual expected-hours override remains the source of length data.
 */
export class IgdbProxyGameLengthProvider implements GameLengthProvider {
  readonly name = 'IGDB (via proxy)';

  constructor(private readonly proxyUrl: string | undefined) {}

  isConfigured(): boolean {
    return Boolean(this.proxyUrl && this.proxyUrl.trim());
  }

  async getEstimate(title: string, signal?: AbortSignal): Promise<GameLengthEstimate | null> {
    if (!this.isConfigured()) return null;
    // Supports both absolute proxy URLs and the same-origin local endpoint.
    const base = typeof window !== 'undefined' ? window.location.origin : 'http://localhost';
    const url = new URL(this.proxyUrl!, base);
    url.searchParams.set('title', title);
    let res: Response;
    try {
      res = await fetch(url.toString(), { signal });
    } catch {
      throw new ProviderError('Could not reach the game-length proxy.', 'network');
    }
    if (!res.ok) throw new ProviderError(`Game-length proxy error (${res.status}).`, 'unknown');
    const data = (await res.json()) as ProxyResponse;
    // No data for this title (unreleased, obscure, or not in IGDB).
    if (
      data.fastSeconds === undefined &&
      data.normalSeconds === undefined &&
      data.completionistSeconds === undefined
    ) {
      return null;
    }
    return {
      provider: 'igdb',
      fastEstimateSeconds: data.fastSeconds,
      normalEstimateSeconds: data.normalSeconds,
      completionistEstimateSeconds: data.completionistSeconds,
      sampleCount: data.sampleCount,
      lastRefreshAt: new Date().toISOString(),
    };
  }
}
