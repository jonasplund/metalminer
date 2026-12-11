import { SongInfo } from '../../types/SongInfo';
import { setlistfmClient } from '../clients/setlistfmClient';
import { ProviderRequestError } from '../fetcher/providerRequestError';

const musicBrainzId = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const lookupTimeoutMs = 10_000;

const normalizeArtistName = (name: string): string => name.normalize('NFC').trim().toLowerCase();

const findArtistId = async (
  artistName: string,
  apiKey: string,
  signal: AbortSignal
): Promise<string | undefined> => {
  const expectedName = normalizeArtistName(artistName);
  if (!expectedName) {
    return;
  }

  let artistId: string | undefined;
  for (let page = 1; ; page++) {
    signal.throwIfAborted();
    const result = await setlistfmClient.searchArtists(artistName.trim(), apiKey, page, signal);
    signal.throwIfAborted();
    if (result.page && result.page !== page) {
      return;
    }

    for (const artist of result.artist ?? []) {
      if (!artist.mbid || normalizeArtistName(artist.name) !== expectedName) {
        continue;
      }

      const match = artist.mbid.toLowerCase();
      if (artistId && artistId !== match) {
        return;
      }
      artistId = match;
    }

    const hasNextPage = result.itemsPerPage > 0 && page * result.itemsPerPage < result.total;
    if (!hasNextPage) {
      return artistId;
    }
  }
};

export const setlistfmSetlist = async (
  songInfo: SongInfo,
  apiKey: string
): Promise<string[] | undefined> => {
  if (!songInfo) {
    return;
  }

  const suppliedId = songInfo.musicBrainzArtistId?.trim();
  if (suppliedId && !musicBrainzId.test(suppliedId)) {
    throw new ProviderRequestError('Invalid MusicBrainz artist ID');
  }
  const deadline = AbortSignal.timeout(lookupTimeoutMs);
  try {
    const artistId = suppliedId
      ? suppliedId.toLowerCase()
      : await findArtistId(songInfo.artist, apiKey, deadline);
    if (!artistId) {
      return;
    }

    deadline.throwIfAborted();
    const response = await setlistfmClient.searchSetlist(artistId, apiKey, deadline);
    deadline.throwIfAborted();
    const setlist = response.setlist?.find((show) => show.sets?.set?.some((set) => set.song?.length));
    return setlist?.sets.set.flatMap((set) => (set.song ?? []).map((song) => song.name));
  } catch (error: unknown) {
    if (deadline.aborted) {
      throw new ProviderRequestError(`setlist.fm lookup timed out after ${lookupTimeoutMs / 1000} seconds`);
    }
    throw error;
  }
};
