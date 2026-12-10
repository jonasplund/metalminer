import { fetchJson } from '../fetcher/fetchJson';
import { fetchString } from '../fetcher/fetchString';

export const wikipediaClient = {
  searchBandPageUrl: async (artist: string): Promise<string | undefined> => {
    const url = new URL('https://en.wikipedia.org/w/api.php');
    url.search = new URLSearchParams({
      action: 'opensearch',
      search: artist,
      limit: '1',
      format: 'json',
    }).toString();

    const result = await fetchJson<unknown>(url.href);
    if (!Array.isArray(result) || !Array.isArray(result[3])) {
      return;
    }

    const [pageUrl] = result[3];
    if (typeof pageUrl === 'string' && pageUrl.startsWith('https://en.wikipedia.org/wiki/')) {
      return pageUrl;
    }
  },
  getBandInfoPageHtml: (link: string): Promise<string> => {
    const wikipediaLink = link
      .replace('en.wikipedia.org', 'en.m.wikipedia.org')
      .replace('/url?q=', '')
      .replace(/\&sa=.*/, '');
    return fetchString(wikipediaLink);
  },
};
