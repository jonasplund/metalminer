import { FunctionCallee } from '../types/FunctionCallee';
import { SongInfo } from '../types/SongInfo';
import { ConfigObject } from '../types/ConfigObject';
import { runProviders } from './runProviders';
import { lastfmSimilarArtists } from './similarArtists/lastfmSimilarArtists';
import { metalArchivesSimilarArtists } from './similarArtists/metalArchivesSimilarArtists';

export const getSimilarArtists = (settings: ConfigObject) => async (
  songInfo: SongInfo
): Promise<{ name: string; data: string[] | undefined }[]> => {
  const functions: FunctionCallee<string[]>[] = [
    {
      name: 'Metal Archives',
      func: metalArchivesSimilarArtists,
      prio: 1,
      enabled: settings.remotesEnabled.metalArchives,
    },
    {
      name: 'lastfm',
      func: (songInfo: SongInfo) => lastfmSimilarArtists(songInfo, settings.lastfm!.apiKey),
      prio: 2,
      enabled: settings.remotesEnabled.lastfm,
    },
  ];
  return runProviders(functions, songInfo, settings.onProviderError);
};
