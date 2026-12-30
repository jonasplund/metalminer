import packageInfo from '../../../package.json';
import {
  MusicBrainzArtist,
  MusicBrainzArtistSearchResponse,
  MusicBrainzReleaseGroup,
  MusicBrainzReleaseGroupSearchResponse,
} from '../../types/musicBrainz';
import { fetchJson } from '../fetcher/fetchJson';

const baseUrl = 'https://musicbrainz.org/ws/2';
const requestIntervalMs = 1100;
const userAgent = `MetalMiner/${packageInfo.version} (https://www.npmjs.com/package/metalminer)`;

let requestQueue: Promise<void> = Promise.resolve();
let nextRequestAt = 0;

const waitForRequestSlot = async (): Promise<void> => {
  const previousRequest = requestQueue;
  let releaseRequest: () => void = () => undefined;
  requestQueue = new Promise<void>((resolveRequest) => {
    releaseRequest = resolveRequest;
  });
  await previousRequest;
  try {
    const delay = Math.max(0, nextRequestAt - Date.now());
    if (delay) await new Promise<void>((resolveDelay) => setTimeout(resolveDelay, delay));
    nextRequestAt = Date.now() + requestIntervalMs;
  } finally {
    releaseRequest();
  }
};

const request = async <T>(url: string): Promise<T> => {
  await waitForRequestSlot();
  return fetchJson<T>(url, {
    headers: {
      Accept: 'application/json',
      'User-Agent': userAgent,
    },
  });
};

const escapeLuceneValue = (value: string): string =>
  value.replace(/[+\-!(){}\[\]^"~*?:\\/]/g, (character) => `\\${character}`);

export const musicBrainzClient = {
  searchArtists: (artistName: string): Promise<MusicBrainzArtistSearchResponse> => {
    const query = `artist:"${escapeLuceneValue(artistName)}"`;
    const params = new URLSearchParams({ query, fmt: 'json', limit: '25' });
    return request(`${baseUrl}/artist?${params}`);
  },
  lookupArtist: (artistId: string): Promise<MusicBrainzArtist> => {
    const params = new URLSearchParams({ inc: 'genres', fmt: 'json' });
    return request(`${baseUrl}/artist/${encodeURIComponent(artistId)}?${params}`);
  },
  searchReleaseGroups: (
    artistId: string,
    albumTitle: string
  ): Promise<MusicBrainzReleaseGroupSearchResponse> => {
    const query = `arid:${artistId} AND releasegroup:"${escapeLuceneValue(albumTitle)}"`;
    const params = new URLSearchParams({ query, fmt: 'json', limit: '25' });
    return request(`${baseUrl}/release-group?${params}`);
  },
  lookupReleaseGroup: (releaseGroupId: string): Promise<MusicBrainzReleaseGroup> => {
    const params = new URLSearchParams({ inc: 'genres', fmt: 'json' });
    return request(`${baseUrl}/release-group/${encodeURIComponent(releaseGroupId)}?${params}`);
  },
};
