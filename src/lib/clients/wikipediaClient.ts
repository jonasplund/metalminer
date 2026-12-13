import { setTimeout as delay } from 'node:timers/promises';
import { fetchJson } from '../fetcher/fetchJson';
import { ProviderRequestError } from '../fetcher/providerRequestError';

interface WikipediaSearchPage {
  title: string;
  pageprops?: { disambiguation?: string; 'wikibase-shortdesc'?: string };
}

interface WikipediaArticle {
  title: string;
  url: string;
}

const musicDescription =
  /\b(?:bands?|(?:musical|music|pop|rock|vocal|hip-hop) groups?|ensembles?|orchestras?|choirs?|duos?|trios?|quartets?|musicians?|singers?|songwriters?|rappers?|composers?|record producers?|vocalists?|guitarists?|drummers?|bassists?|keyboardists?|djs?)\b/i;
const titleQualifier = /\s+\(([^()]*)\)$/;
const requestOptions: RequestInit = {
  headers: { 'User-Agent': 'MetalMiner/3 (https://www.npmjs.com/package/metalminer)' },
};
const defaultRetryDelayMs = 5_000;
const maxRetryWaitMs = 6_000;
let cooldown: { until: number; status: number } | undefined;

const requestWikipedia = async <T>(request: () => Promise<T>): Promise<T> => {
  const stopWaitingAt = Date.now() + maxRetryWaitMs;

  for (let attempt = 0; ; attempt++) {
    while (cooldown && cooldown.until > Date.now()) {
      if (cooldown.until > stopWaitingAt) {
        throw new ProviderRequestError(
          'Wikipedia requested a longer retry delay',
          cooldown.status,
          cooldown.until - Date.now()
        );
      }
      await delay(cooldown.until - Date.now());
    }

    try {
      return await request();
    } catch (error: unknown) {
      if (
        !(error instanceof ProviderRequestError) ||
        (error.status !== 429 && error.status !== 503)
      ) {
        throw error;
      }

      const retryAt = Date.now() + (error.retryAfterMs ?? defaultRetryDelayMs);
      if (!cooldown || retryAt >= cooldown.until) {
        cooldown = { until: retryAt, status: error.status };
      }
      if (attempt || cooldown.until > stopWaitingAt) {
        throw error;
      }
    }
  }
};

export const normalizeWikipediaTitle = (title: string): string =>
  title.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();

const searchPhrase = (phrase: string): string => `"${phrase.replace(/["\\]/g, '\\$&')}"`;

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
  searchBandPage: async (artist: string, album: string): Promise<WikipediaArticle | undefined> => {
    const release = album.trim();
    const url = new URL('https://en.wikipedia.org/w/api.php');
    url.search = new URLSearchParams({
      action: 'query',
      generator: 'search',
      gsrsearch: `${searchPhrase(artist)} ${release ? searchPhrase(release) : 'band'}`,
      gsrnamespace: '0',
      gsrlimit: '10',
      prop: 'pageprops',
      ppprop: 'disambiguation|wikibase-shortdesc',
      format: 'json',
      formatversion: '2',
    }).toString();

    const result = await requestWikipedia(() =>
      fetchJson<{ query?: { pages?: WikipediaSearchPage[] } }>(url.href, requestOptions)
    );
    const pages = result?.query?.pages;
    if (!Array.isArray(pages)) {
      return;
    }

    const normalizedArtist = normalizeWikipediaTitle(artist);
    const candidates = pages.filter((page) => page && matchesArtist(page, normalizedArtist));
    if (candidates.length !== 1) {
      return;
    }

    const [match] = candidates;
    if (!release && normalizeWikipediaTitle(match.title) !== normalizedArtist) {
      return;
    }

    return {
      title: match.title,
      url: `https://en.wikipedia.org/wiki/${encodeURIComponent(match.title.replace(/ /g, '_'))}`,
    };
  },
  getBandInfoPageHtml: async (title: string): Promise<string> => {
    const url = new URL('https://en.wikipedia.org/w/api.php');
    url.search = new URLSearchParams({
      action: 'parse',
      page: title,
      prop: 'text',
      disableeditsection: '1',
      format: 'json',
      formatversion: '2',
    }).toString();

    const result = await requestWikipedia(() =>
      fetchJson<{ parse?: { title?: string; text?: string } }>(url.href, requestOptions)
    );
    if (
      typeof result?.parse?.title !== 'string' ||
      normalizeWikipediaTitle(result.parse.title) !== normalizeWikipediaTitle(title) ||
      typeof result.parse.text !== 'string'
    ) {
      throw new ProviderRequestError('Wikipedia returned invalid article data');
    }
    return result.parse.text;
  },
};
