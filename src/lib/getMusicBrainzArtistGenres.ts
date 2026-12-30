import { ConfigObject } from '../types/ConfigObject';
import { FunctionCallee } from '../types/FunctionCallee';
import { MusicBrainzArtistGenreLookup } from '../types/MusicBrainzGenres';
import { SongInfo } from '../types/SongInfo';
import { musicBrainzArtistGenres } from './artistGenres/musicBrainzArtistGenres';
import { runProviders } from './runProviders';

export const getMusicBrainzArtistGenres =
  (settings: ConfigObject) =>
  async (
    songInfo: SongInfo
  ): Promise<{ name: string; data: MusicBrainzArtistGenreLookup | undefined }[]> => {
    const providers: FunctionCallee<MusicBrainzArtistGenreLookup>[] = [
      {
        name: 'MusicBrainz',
        func: musicBrainzArtistGenres,
        prio: 1,
        enabled: settings.remotesEnabled.musicBrainz ?? true,
      },
    ];
    return runProviders(providers, songInfo, settings.onProviderError);
  };
