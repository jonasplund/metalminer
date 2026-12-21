import { FunctionCallee } from '../types/FunctionCallee';
import { SongInfo } from '../types/SongInfo';
import { ConfigObject } from '../types/ConfigObject';
import { runProviders } from './runProviders';
import { metalArchivesLyrics } from './lyrics/metalArchivesLyrics';
import { songLyricsLyrics } from './lyrics/songLyricsLyrics';
import { lrclibLyrics } from './lyrics/lrclibLyrics';

export const getLyrics = (settings: ConfigObject) => async (songInfo: SongInfo) => {
  const functions: FunctionCallee<string>[] = [
    {
      name: 'Metal Archives',
      func: metalArchivesLyrics,
      prio: 1,
      enabled: settings.remotesEnabled.metalArchives,
    },
    {
      name: 'Song Lyrics',
      func: songLyricsLyrics,
      prio: 2,
      enabled: settings.remotesEnabled.songLyrics,
    },
    {
      name: 'LRCLIB',
      func: lrclibLyrics,
      prio: 3,
      enabled: settings.remotesEnabled.lrclib ?? settings.remotesEnabled.songLyrics,
    },
  ];
  return runProviders(functions, songInfo, settings.onProviderError);
};
