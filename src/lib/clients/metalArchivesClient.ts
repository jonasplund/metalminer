import { MetalArchivesSearchResponse } from '../../types/metalArchives';
import { fetchJson } from '../fetcher/fetchJson';
import { fetchString } from '../fetcher/fetchString';

const baseUrl = 'https://www.metal-archives.com';

const stripTrackPrefix = (input: string): string => input.replace(/^[0-9]{2,3} - /, '');

const searchAlbums = async (album: string, artist: string): Promise<MetalArchivesSearchResponse> => {
  const query = new URLSearchParams({
    bandName: artist,
    releaseTitle: album.replace(/\(.*?\)/gi, ''),
  });
  return fetchJson<MetalArchivesSearchResponse>(`${baseUrl}/search/ajax-advanced/searching/albums/?${query}`);
};

export const metalArchivesClient = {
  searchSongs: async (
    title: string,
    artist: string,
    album: string
  ): Promise<MetalArchivesSearchResponse> => {
    const query = new URLSearchParams({
      songTitle: stripTrackPrefix(title),
      bandName: stripTrackPrefix(artist),
      releaseTitle: stripTrackPrefix(album),
    });
    return fetchJson<MetalArchivesSearchResponse>(`${baseUrl}/search/ajax-advanced/searching/songs/?${query}`);
  },
  getLyrics: async (songId: string): Promise<string> => {
    const href = `${baseUrl}/release/ajax-view-lyrics/id/${songId}`;
    return fetchString(href);
  },
  getSimilarArtists: async (
    artist: string,
    album: string
  ): Promise<MetalArchivesSearchResponse> => searchAlbums(album, artist),
  searchAlbums,
  getBandInfo: async (bandId: string): Promise<string> => {
    const readMoreUrl = `${baseUrl}/band/read-more/id/${bandId}`;
    return fetchString(readMoreUrl);
  },
  getRecommendations: async (bandId: string): Promise<string> =>
    fetchString(`${baseUrl}/band/ajax-recommendations/id/${bandId}`),
};
