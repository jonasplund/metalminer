import { DataFetcher } from '../../types/DataFetcher';
import { SongInfo } from '../../types/SongInfo';
import { metalArchivesClient, stripAlbumEdition, stripTrackPrefix } from '../clients/metalArchivesClient';
import { ProviderRequestError } from '../fetcher/providerRequestError';
import { parseHtml } from '../parseHtml';
import { sanitizeHtml } from '../sanitizeHtml';

const normalizeName = (name: string): string =>
  stripTrackPrefix(name).normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();

const getLyricsForRelease = async (
  songInfo: SongInfo,
  release: string,
  attemptedIds: Set<string>
): Promise<string | undefined> => {
  const searchResponse = await metalArchivesClient.searchSongs(
    songInfo.title,
    songInfo.artist,
    release
  );
  if (searchResponse.iTotalDisplayRecords < 1 || !searchResponse.aaData.length) {
    return;
  }

  const cell = parseHtml('').createElement('template');
  const matchesName = (markup: string, expected: string): boolean => {
    cell.innerHTML = markup;
    return normalizeName(cell.content.textContent ?? '') === expected;
  };
  const artist = normalizeName(songInfo.artist);
  const album = normalizeName(release);
  const title = normalizeName(songInfo.title);

  for (const [artistCell, albumCell, , titleCell, linkCell] of searchResponse.aaData) {
    if (
      !linkCell ||
      !matchesName(artistCell, artist) ||
      !matchesName(albumCell, album) ||
      !matchesName(titleCell, title)
    ) {
      continue;
    }

    cell.innerHTML = linkCell;
    const lyricLink = cell.content.querySelector('[id^="lyricsLink_"]');
    const songId = lyricLink?.id.match(/^lyricsLink_(\d+)$/)?.[1];
    if (!songId || attemptedIds.has(songId)) {
      continue;
    }

    attemptedIds.add(songId);
    let lyricsResponse: string;
    try {
      lyricsResponse = await metalArchivesClient.getLyrics(songId);
    } catch (error: unknown) {
      if (error instanceof ProviderRequestError && (error.status === 404 || error.status === 410)) {
        continue;
      }
      throw error;
    }
    if (!/lyrics not available/i.test(lyricsResponse)) {
      const lyrics = sanitizeHtml(lyricsResponse).trim();
      if (lyrics) {
        return lyrics;
      }
    }
  }
};

export const metalArchivesLyrics: DataFetcher<string> = async (songInfo: SongInfo) => {
  if (!songInfo || !songInfo.title) {
    return;
  }

  const attemptedIds = new Set<string>();
  const lyrics = await getLyricsForRelease(songInfo, songInfo.album, attemptedIds);
  if (lyrics) {
    return lyrics;
  }

  const baseRelease = stripAlbumEdition(songInfo.album);
  if (baseRelease && baseRelease !== songInfo.album) {
    return getLyricsForRelease(songInfo, baseRelease, attemptedIds);
  }
};
