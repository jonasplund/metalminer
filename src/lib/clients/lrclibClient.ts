import packageInfo from '../../../package.json';
import { SongInfo } from '../../types/SongInfo';
import { fetchJson } from '../fetcher/fetchJson';

interface LrclibLyricsRecord {
  plainLyrics?: string | null;
  syncedLyrics?: string | null;
  instrumental?: boolean;
}

const baseUrl = 'https://lrclib.net/api/get';
const userAgent = `MetalMiner/${packageInfo.version} (https://www.npmjs.com/package/metalminer)`;

export const lrclibClient = {
  getLyrics: async (songInfo: SongInfo): Promise<LrclibLyricsRecord> => {
    const params = new URLSearchParams({
      artist_name: songInfo.artist,
      track_name: songInfo.title.replace(/^[0-9]{2,3} - /, ''),
    });
    if (songInfo.album.trim()) {
      params.set('album_name', songInfo.album);
    }
    if (
      songInfo.duration &&
      Number.isFinite(songInfo.duration) &&
      songInfo.duration >= 1 &&
      songInfo.duration <= 3600
    ) {
      params.set('duration', String(Math.round(songInfo.duration)));
    }
    return fetchJson<LrclibLyricsRecord>(`${baseUrl}?${params}`, {
      headers: { 'User-Agent': userAgent },
    });
  },
};
