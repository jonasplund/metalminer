import { ConfigObject } from '../types/ConfigObject';
import { FunctionCallee } from '../types/FunctionCallee';
import { MusicBrainzReleaseGroupGenreLookup } from '../types/MusicBrainzGenres';
import { SongInfo } from '../types/SongInfo';
import { musicBrainzReleaseGroupGenres } from './albumGenres/musicBrainzReleaseGroupGenres';
import { runProviders } from './runProviders';

export const getMusicBrainzReleaseGroupGenres =
  (settings: ConfigObject) =>
  async (
    songInfo: SongInfo
  ): Promise<{ name: string; data: MusicBrainzReleaseGroupGenreLookup | undefined }[]> => {
    const providers: FunctionCallee<MusicBrainzReleaseGroupGenreLookup>[] = [
      {
        name: 'MusicBrainz',
        func: musicBrainzReleaseGroupGenres,
        prio: 1,
        enabled: settings.remotesEnabled.musicBrainz ?? true,
      },
    ];
    return runProviders(providers, songInfo, settings.onProviderError);
  };
