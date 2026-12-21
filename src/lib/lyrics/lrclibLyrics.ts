import { DataFetcher } from '../../types/DataFetcher';
import { SongInfo } from '../../types/SongInfo';
import { lrclibClient } from '../clients/lrclibClient';
import { ProviderRequestError } from '../fetcher/providerRequestError';
import { parseHtml } from '../parseHtml';
import { sanitizeHtml } from '../sanitizeHtml';

const getSyncedLyricsAsPlainText = (lyrics: string): string =>
  lyrics
    .split(/\r\n?|\n/)
    .map((line) => line.replace(/\[\d{1,2}:\d{2}(?:\.\d{1,3})?\]\s*/g, '').trim())
    .filter((line) => !/^\s*\[[a-z]+:.*\]\s*$/i.test(line))
    .join('\n');

const formatLyrics = (lyrics: string): string => {
  const document = parseHtml('');
  const container = document.createElement('div');
  const lines = lyrics.replace(/\r\n?/g, '\n').split('\n');
  lines.forEach((line, index) => {
    if (index) {
      container.appendChild(document.createElement('br'));
    }
    container.appendChild(document.createTextNode(line));
  });
  return sanitizeHtml(container.innerHTML);
};

export const lrclibLyrics: DataFetcher<string> = async (songInfo: SongInfo) => {
  if (!songInfo?.artist || !songInfo.title) {
    return;
  }

  let record: Awaited<ReturnType<typeof lrclibClient.getLyrics>>;
  try {
    record = await lrclibClient.getLyrics(songInfo);
  } catch (error: unknown) {
    if (error instanceof ProviderRequestError && error.status === 404) {
      return;
    }
    throw error;
  }

  if (record.instrumental) {
    return;
  }
  const lyrics =
    record.plainLyrics?.trim() || getSyncedLyricsAsPlainText(record.syncedLyrics ?? '').trim();
  return lyrics ? formatLyrics(lyrics) : undefined;
};
