import { SetlistfmSearchResult } from '../../types/setlistfm';
import { fetchJson } from '../fetcher/fetchJson';

const baseUrl = 'https://api.setlist.fm/rest/1.0';

export const setlistfmClient = {
  searchArtists: async (artist: string, apiKey: string): Promise<SetlistfmSearchResult> => {
    const query = new URLSearchParams({ artistName: artist });
    const searchArtistUrl = `${baseUrl}/search/artists?${query}`;
    const response = await fetchJson<SetlistfmSearchResult>(searchArtistUrl, {
      headers: { 'x-api-key': apiKey, Accept: 'application/json' },
    });
    return response;
  },
  searchSetlist: async (mbid: string, apiKey: string): Promise<SetlistfmSearchResult> => {
    const searchSetlistUrl = `${baseUrl}/artist/${mbid}/setlists`;
    const response = await fetchJson<SetlistfmSearchResult>(searchSetlistUrl, {
      headers: { 'x-api-key': apiKey, Accept: 'application/json' },
    });
    return response;
  },
};
