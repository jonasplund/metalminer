import { LastfmSimilarArtistsResponse } from '../../types/lastfm';
import { fetchJson } from '../fetcher/fetchJson';

const baseUrl = 'https://ws.audioscrobbler.com/2.0';

export const lastfmClient = {
  getSimilarArtists: async (artist: string, apiKey: string): Promise<LastfmSimilarArtistsResponse> => {
    const query = new URLSearchParams({
      method: 'artist.getsimilar',
      artist: artist.toLowerCase(),
      api_key: apiKey,
      format: 'json',
    });
    return fetchJson<LastfmSimilarArtistsResponse>(`${baseUrl}/?${query}`);
  },
};
