import { GoogleCustomSearchResult } from '../../types/youtube';
import { ConfigObject } from '../../types/ConfigObject';
import { fetchJson } from '../fetcher/fetchJson';

const baseUrl = 'https://www.googleapis.com/customsearch/v1';

export const youtubeClient = {
  getVideo: async (
    artist: string,
    title: string,
    { googleApiKey, customYoutubeSearchEngine }: NonNullable<ConfigObject['youtube']>
  ): Promise<GoogleCustomSearchResult> => {
    artist = artist.toLowerCase().replace(/ /g, '+');
    title = title
      .toLowerCase()
      .replace(/^[0-9]{2,3} - /, '')
      .replace(/ /g, '+');
    const url = `${baseUrl}?q=${[artist, title].join(
      '+'
    )}+official&key=${googleApiKey}&cx=${customYoutubeSearchEngine}`;
    return fetchJson<GoogleCustomSearchResult>(url);
  },
};
