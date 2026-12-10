import { ConfigObject } from '../../types/ConfigObject';
import { YouTubeSearchResponse } from '../../types/youtube';
import { fetchJson } from '../fetcher/fetchJson';

const baseUrl = 'https://youtube.googleapis.com/youtube/v3/search';

export const youtubeClient = {
  getVideo: async (
    artist: string,
    title: string,
    { googleApiKey }: NonNullable<ConfigObject['youtube']>
  ): Promise<YouTubeSearchResponse> => {
    const url = new URL(baseUrl);
    url.search = new URLSearchParams({
      part: 'snippet',
      type: 'video',
      q: `${artist} ${title.replace(/^[0-9]{2,3} - /, '')} official`,
      videoEmbeddable: 'true',
      maxResults: '1',
      fields: 'items(id/videoId)',
      key: googleApiKey,
    }).toString();
    return fetchJson<YouTubeSearchResponse>(url.href);
  },
};
