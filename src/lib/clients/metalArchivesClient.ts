import { MetalArchivesSearchResponse } from '../../types/metalArchives';
import { fetchJson } from '../fetcher/fetchJson';
import { fetchString } from '../fetcher/fetchString';
import { ProviderRequestError } from '../fetcher/providerRequestError';
import { parseHtml } from '../parseHtml';

const baseUrl = 'https://www.metal-archives.com';

const inFlightSearches = new Map<string, Promise<MetalArchivesSearchResponse>>();

export const stripTrackPrefix = (input: string): string => input.replace(/^[0-9]{2,3} - /, '');

export const stripAlbumEdition = (album: string): string => album.replace(/\(.*?\)/g, '').trim();

const normalizeLabel = (label: string): string =>
  label.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();

export const getMetalArchivesBandLinks = (
  container: ParentNode
): { id: string; name: string }[] => {
  const links: { id: string; name: string }[] = [];
  for (const anchor of container.querySelectorAll('a[href]')) {
    const href = anchor.getAttribute('href');
    if (!href || !URL.canParse(href, baseUrl)) {
      continue;
    }

    const url = new URL(href, baseUrl);
    if (
      (url.protocol === 'https:' || url.protocol === 'http:') &&
      (url.hostname === 'www.metal-archives.com' || url.hostname === 'metal-archives.com')
    ) {
      const bandId = url.pathname.match(/^\/bands\/[^/]+\/(\d+)\/?$/)?.[1];
      const name = anchor.textContent?.trim();
      if (bandId && name) {
        links.push({ id: bandId, name });
      }
    }
  }
  return links;
};

export const findMetalArchivesBandId = (
  rows: string[][] | undefined,
  artist: string,
  album?: string
): string | undefined => {
  if (!rows?.length) {
    return;
  }

  const expectedArtist = normalizeLabel(artist);
  const expectedAlbum = album ? normalizeLabel(album) : undefined;
  const baseAlbum = album ? normalizeLabel(stripAlbumEdition(album)) : undefined;
  const cell = parseHtml('').createElement('template');
  let baseBandId: string | undefined;

  for (const [artistMarkup, albumMarkup] of rows) {
    if (!artistMarkup || !albumMarkup) {
      continue;
    }

    cell.innerHTML = artistMarkup;
    const bandId = getMetalArchivesBandLinks(cell.content).find(
      ({ name }) => normalizeLabel(name) === expectedArtist
    )?.id;
    if (!bandId) {
      continue;
    }
    if (!expectedAlbum) {
      return bandId;
    }

    cell.innerHTML = albumMarkup;
    const release = normalizeLabel(cell.content.textContent ?? '');
    if (release !== expectedAlbum && release !== baseAlbum) {
      continue;
    }
    if (release === expectedAlbum) {
      return bandId;
    }
    baseBandId ??= bandId;
  }

  return baseBandId;
};

export const findMetalArchivesBandUrl = (
  rows: string[][] | undefined,
  bandId: string
): string | undefined => {
  if (!rows?.length) return;

  const template = parseHtml('').createElement('template');
  for (const [artistMarkup] of rows) {
    if (!artistMarkup) continue;
    template.innerHTML = artistMarkup;
    const anchor = [...template.content.querySelectorAll('a[href]')].find((candidate) => {
      const href = candidate.getAttribute('href');
      if (!href || !URL.canParse(href, baseUrl)) return false;
      const url = new URL(href, baseUrl);
      return (
        (url.protocol === 'https:' || url.protocol === 'http:') &&
        (url.hostname === 'www.metal-archives.com' || url.hostname === 'metal-archives.com') &&
        url.pathname.match(/^\/bands\/[^/]+\/(\d+)\/?$/)?.[1] === bandId
      );
    });
    const href = anchor?.getAttribute('href');
    if (href) return new URL(href, baseUrl).toString();
  }
};

const search = async (
  category: 'albums' | 'songs',
  query: URLSearchParams
): Promise<MetalArchivesSearchResponse> => {
  const url = `${baseUrl}/search/ajax-advanced/searching/${category}/?${query}`;
  const pendingSearch = inFlightSearches.get(url);
  if (pendingSearch) {
    return pendingSearch;
  }

  const searchPromise = (async (): Promise<MetalArchivesSearchResponse> => {
    const response = await fetchJson<MetalArchivesSearchResponse>(url);
    if (response.error) {
      throw new ProviderRequestError(`Metal Archives returned an error for its ${category} search`);
    }
    return response;
  })();
  const sharedSearchPromise = searchPromise.finally(() => {
    if (inFlightSearches.get(url) === sharedSearchPromise) {
      inFlightSearches.delete(url);
    }
  });
  inFlightSearches.set(url, sharedSearchPromise);
  return sharedSearchPromise;
};

const searchAlbums = async (
  album: string,
  artist: string
): Promise<MetalArchivesSearchResponse> => {
  const query = new URLSearchParams({
    bandName: artist,
    releaseTitle: stripAlbumEdition(album),
  });
  return search('albums', query);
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
    return search('songs', query);
  },
  getLyrics: async (songId: string): Promise<string> => {
    const href = `${baseUrl}/release/ajax-view-lyrics/id/${songId}`;
    return fetchString(href);
  },
  getSimilarArtists: async (artist: string, album: string): Promise<MetalArchivesSearchResponse> =>
    searchAlbums(album, artist),
  searchAlbums,
  getBandInfo: async (bandId: string): Promise<string> => {
    const readMoreUrl = `${baseUrl}/band/read-more/id/${bandId}`;
    return fetchString(readMoreUrl);
  },
  getBandPageHtml: async (bandUrl: string): Promise<string> => fetchString(bandUrl),
  getRecommendations: async (bandId: string): Promise<string> =>
    fetchString(`${baseUrl}/band/ajax-recommendations/id/${bandId}`),
};
