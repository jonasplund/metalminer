import { fetchString } from '../fetcher/fetchString';

const baseUrl = 'http://www.google.com/search';

export const googleClient = {
  searchBandWikipediaHtml: async (artist: string): Promise<string> => {
    const query = new URLSearchParams({ q: `${artist} band site:en.wikipedia.org` });
    return fetchString(`${baseUrl}?${query}`);
  },
};
