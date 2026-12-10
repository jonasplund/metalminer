import nodeFetch from 'node-fetch';
import { MetalArchivesSearchResponse } from '../../types/metalArchives';

const baseUrl = 'https://www.metal-archives.com';

const fetchMetalArchives = async (url: string): Promise<Pick<Response, 'json' | 'text'>> => {
  const response = await (globalThis.fetch ?? nodeFetch)(url);
  if (!response.ok) {
    throw new Error(`Metal Archives returned HTTP ${response.status} for ${url}`);
  }
  return response;
};

const fetchSearchResults = async (url: string): Promise<MetalArchivesSearchResponse> =>
  (await fetchMetalArchives(url)).json();

const normalizeQs = (input: string) =>
  encodeURI(input.replace(/^[0-9]{2,3} - /, '').replace(/ /g, '+'));

export const metalArchivesClient = {
  searchSongs: async (
    title: string,
    artist: string,
    album: string
  ): Promise<MetalArchivesSearchResponse> => {
    // https://www.metal-archives.com/search/advanced/searching/songs?songTitle=%21+%28Foreword%29&bandName=Pain+of+Salvation&releaseTitle=Entropia&lyrics=&genre=
    const searchUrl = `${baseUrl}/search/ajax-advanced/searching/songs/?songTitle=${normalizeQs(
      title
    )}&bandName=${normalizeQs(artist)}&releaseTitle=${normalizeQs(album)}`;
    return fetchSearchResults(searchUrl);
  },
  getLyrics: async (songId: string): Promise<string> => {
    const href = `${baseUrl}/release/ajax-view-lyrics/id/${songId}`;
    return (await fetchMetalArchives(href)).text();
  },
  getSimilarArtists: async (
    artist: string,
    album: string
  ): Promise<MetalArchivesSearchResponse> => {
    artist = artist.replace(/ /gi, '+');
    album = album.replace(/\(.*?\)/gi, '').replace(/ /gi, '+');
    const url = `${baseUrl}/search/ajax-advanced/searching/albums/?bandName=${artist}&releaseTitle=${album}`;
    return fetchSearchResults(url);
  },
  searchAlbums: async (album: string, artist: string): Promise<MetalArchivesSearchResponse> => {
    var uri = `${baseUrl}/search/ajax-advanced/searching/albums/?bandName=${artist.replace(
      / /gi,
      '+'
    )}&releaseTitle=${album.replace(/\(.*?\)/gi, '').replace(/ /gi, '+')}`;
    return fetchSearchResults(uri);
  },
  getBandInfo: async (bandId: string): Promise<string> => {
    const readMoreUrl = `${baseUrl}/band/read-more/id/${bandId}`;
    return (await fetchMetalArchives(readMoreUrl)).text();
  },
  getRecommendations: async (bandId: string): Promise<string> =>
    (await fetchMetalArchives(`${baseUrl}/band/ajax-recommendations/id/${bandId}`)).text(),
};
