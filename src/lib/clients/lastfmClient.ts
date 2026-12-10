import { LastfmSimilarArtistsResponse } from '../../types/lastfm';
import { fetchJson } from '../fetcher/fetchJson';

const baseUrl = 'https://ws.audioscrobbler.com/2.0';

export const lastfmClient = {
  getSimilarArtists: async (artist: string, apiKey: string): Promise<LastfmSimilarArtistsResponse> => {
    artist = artist.toLowerCase().replace(/ /gi, '+');
    const url = `${baseUrl}/?method=artist.getsimilar&artist=${artist}&api_key=${apiKey}&format=json`;
    return fetchJson<LastfmSimilarArtistsResponse>(url);
  },
};
