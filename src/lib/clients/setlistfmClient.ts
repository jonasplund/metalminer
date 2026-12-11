import { SetlistfmSearchResult } from '../../types/setlistfm';
import { fetchJson } from '../fetcher/fetchJson';

const baseUrl = 'https://api.setlist.fm/rest/1.0';

export const setlistfmClient = {
  searchArtists: (
    artist: string,
    apiKey: string,
    page: number = 1,
    signal?: AbortSignal
  ): Promise<SetlistfmSearchResult> => {
    const query = new URLSearchParams({ artistName: artist });
    if (page > 1) {
      query.set('p', String(page));
    }
    const searchArtistUrl = `${baseUrl}/search/artists?${query}`;
    return fetchJson<SetlistfmSearchResult>(searchArtistUrl, {
      headers: { 'x-api-key': apiKey, Accept: 'application/json' },
      sameOriginRedirects: true,
      signal,
    });
  },
  searchSetlist: (mbid: string, apiKey: string, signal?: AbortSignal): Promise<SetlistfmSearchResult> => {
    const searchSetlistUrl = `${baseUrl}/artist/${encodeURIComponent(mbid)}/setlists`;
    return fetchJson<SetlistfmSearchResult>(searchSetlistUrl, {
      headers: { 'x-api-key': apiKey, Accept: 'application/json' },
      sameOriginRedirects: true,
      signal,
    });
  },
};
