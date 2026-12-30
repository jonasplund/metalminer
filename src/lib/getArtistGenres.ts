import { ArtistGenres } from '../types/ArtistGenres';
import { ConfigObject } from '../types/ConfigObject';
import { FunctionCallee } from '../types/FunctionCallee';
import { SongInfo } from '../types/SongInfo';
import { metalArchivesArtistGenres } from './artistGenres/metalArchivesArtistGenres';
import { runProviders } from './runProviders';

export const getArtistGenres = (settings: ConfigObject) => async (
  songInfo: SongInfo
): Promise<{ name: string; data: ArtistGenres | undefined }[]> => {
  const providers: FunctionCallee<ArtistGenres>[] = [
    {
      name: 'Metal Archives',
      func: metalArchivesArtistGenres,
      prio: 1,
      enabled: settings.remotesEnabled.metalArchives,
    },
  ];
  return runProviders(providers, songInfo, settings.onProviderError);
};
