import { fetchJson } from '../fetcher/fetchJson';
import { fetchString } from '../fetcher/fetchString';

interface WikipediaSearchPage {
  title: string;
  index?: number;
  pageprops?: { disambiguation?: string; 'wikibase-shortdesc'?: string };
}

interface WikipediaArticle {
  title: string;
  url: string;
}

const musicDescription = /\b(?:bands?|(?:musical|music|pop|rock|vocal|hip-hop) groups?|ensembles?|orchestras?|choirs?|duos?|trios?|quartets?|musicians?|singers?|songwriters?|rappers?|composers?|record producers?|vocalists?|guitarists?|drummers?|bassists?|keyboardists?|djs?)\b/i;
const titleQualifier = /\s+\(([^()]*)\)$/;

export const normalizeWikipediaTitle = (title: string): string =>
  title.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();

const matchesArtist = (page: WikipediaSearchPage, artist: string): boolean => {
  if (typeof page.title !== 'string' || page.pageprops?.disambiguation !== undefined) {
    return false;
  }

  const title = normalizeWikipediaTitle(page.title);
  const qualifier = title.match(titleQualifier)?.[1];
  if (title !== artist && title.replace(titleQualifier, '') !== artist) {
    return false;
  }

  const description = page.pageprops?.['wikibase-shortdesc'];
  return typeof description === 'string'
    ? musicDescription.test(description.split(/\b(?:by|about|for|from|of|featuring)\b/i, 1)[0])
    : Boolean(qualifier && musicDescription.test(qualifier));
};

export const wikipediaClient = {
  searchBandPage: async (artist: string): Promise<WikipediaArticle | undefined> => {
    const url = new URL('https://en.wikipedia.org/w/api.php');
    url.search = new URLSearchParams({
      action: 'query',
      generator: 'search',
      gsrsearch: `"${artist.replace(/["\\]/g, '\\$&')}" band`,
      gsrnamespace: '0',
      gsrlimit: '10',
      prop: 'pageprops',
      ppprop: 'disambiguation|wikibase-shortdesc',
      format: 'json',
      formatversion: '2',
    }).toString();

    const result = await fetchJson<{ query?: { pages?: WikipediaSearchPage[] } }>(url.href);
    const pages = result?.query?.pages;
    if (!Array.isArray(pages)) {
      return;
    }

    const normalizedArtist = normalizeWikipediaTitle(artist);
    const match = pages
      .filter((page) => page && matchesArtist(page, normalizedArtist))
      .sort((a, b) => (a.index ?? Infinity) - (b.index ?? Infinity))[0];
    if (match) {
      return {
        title: match.title,
        url: `https://en.m.wikipedia.org/wiki/${encodeURIComponent(match.title.replace(/ /g, '_'))}`,
      };
    }
  },
  getBandInfoPageHtml: (url: string): Promise<string> => fetchString(url),
};
