import { ArtistMedia } from '../types/ArtistMedia';
import { ConfigObject } from '../types/ConfigObject';
import { FunctionCallee } from '../types/FunctionCallee';
import { SongInfo } from '../types/SongInfo';
import { metalArchivesArtistMedia } from './artistMedia/metalArchivesArtistMedia';
import { wikimediaArtistMedia } from './artistMedia/wikimediaArtistMedia';
import { runProviders } from './runProviders';

export const getArtistMedia = (settings: ConfigObject) => async (
  songInfo: SongInfo
): Promise<{ name: string; data: ArtistMedia | undefined }[]> => {
  const providers: FunctionCallee<ArtistMedia>[] = [
    {
      name: 'Metal Archives',
      func: metalArchivesArtistMedia,
      prio: 1,
      enabled: settings.remotesEnabled.metalArchives,
    },
    {
      name: 'Wikimedia Commons',
      func: wikimediaArtistMedia,
      prio: 2,
      enabled: true,
    },
  ];
  return runProviders(providers, songInfo, settings.onProviderError);
};
