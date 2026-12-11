import { FunctionCallee } from '../types/FunctionCallee';
import { SongInfo } from '../types/SongInfo';
import { ConfigObject } from '../types/ConfigObject';
import { isYouTubeEnabled } from './config';
import { runProviders } from './runProviders';
import { youtubeVideo } from './videos/youtubeVideo';

export const getVideo = (settings: ConfigObject) => async (songInfo: SongInfo) => {
  const functions: FunctionCallee<string>[] = [
    {
      name: 'Youtube',
      func: (songInfo: SongInfo) => youtubeVideo(songInfo, settings.youtube!),
      prio: 1,
      enabled: isYouTubeEnabled(settings.remotesEnabled),
    },
  ];
  return runProviders(functions, songInfo, settings.onProviderError);
};
