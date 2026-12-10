import { SongInfo } from '../../types/SongInfo';
import { ConfigObject } from '../../types/ConfigObject';
import { youtubeClient } from '../clients/youtubeClient';

export const youtubeVideo = async (
  songInfo: SongInfo,
  settings: NonNullable<ConfigObject['youtube']>
): Promise<string | undefined> => {
  if (!songInfo || !songInfo.artist || !songInfo.title) {
    return;
  }
  const searchResponse = await youtubeClient.getVideo(songInfo.artist, songInfo.title, settings);
  const videoId = searchResponse?.items?.[0]?.id?.videoId;
  return typeof videoId === 'string' && /^[\w-]{11}$/.test(videoId) ? videoId : undefined;
};
