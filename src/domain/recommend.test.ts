import { describe, expect, it } from 'vitest';
import { becauseYouLiked } from './recommend';
import { buildLibraryItem } from './media';

describe('becauseYouLiked', () => {
  it('suggests planned titles that share genres with liked finishes', () => {
    const liked = buildLibraryItem({
      mediaType: 'movie',
      metadata: { title: 'Blade Runner', genres: ['Sci-Fi', 'Drama'], releaseState: 'released' },
      trackingState: 'completed',
    });
    const pick = buildLibraryItem({
      mediaType: 'movie',
      metadata: { title: 'Arrival', genres: ['Sci-Fi'], releaseState: 'released' },
      trackingState: 'planned',
    });
    const other = buildLibraryItem({
      mediaType: 'movie',
      metadata: { title: 'A Comedy', genres: ['Comedy'], releaseState: 'released' },
      trackingState: 'planned',
    });
    expect(becauseYouLiked([liked, pick, other]).map((i) => i.metadata.title)).toEqual(['Arrival']);
  });
});
