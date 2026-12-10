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
  if (!searchResponse || !searchResponse.items || searchResponse.items.length === 0) {
    return;
  }
  const link = searchResponse.items[0].link;
  const matches = link.match(/watch\?v=(.*?)$/);
  return matches?.[1];
};
