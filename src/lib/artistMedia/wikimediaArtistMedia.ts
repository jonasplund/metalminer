import { ArtistMedia, ArtistMediaAsset } from '../../types/ArtistMedia';
import { SongInfo } from '../../types/SongInfo';
import { fetchJson } from '../fetcher/fetchJson';
import { ProviderRequestError } from '../fetcher/providerRequestError';
import { parseHtml } from '../parseHtml';
import { fetchArtistImage } from './fetchArtistImage';

interface WikidataBinding {
  item?: { value: string };
  image?: { value: string };
}

interface WikidataResponse {
  results?: { bindings?: WikidataBinding[] };
}

interface CommonsMetadataValue {
  value?: string;
}

interface CommonsImageInfo {
  thumburl?: string;
  descriptionurl?: string;
  extmetadata?: Record<string, CommonsMetadataValue>;
}

interface CommonsResponse {
  query?: { pages?: Array<{ imageinfo?: CommonsImageInfo[] }> };
}

const userAgent = 'MetalMiner/3 (https://www.npmjs.com/package/metalminer)';
const wikidataImagePrefix = '/wiki/Special:FilePath/';

const getImageFilename = (imageUrl: string | undefined): string | undefined => {
  if (!imageUrl || !URL.canParse(imageUrl)) return undefined;
  const url = new URL(imageUrl);
  if (
    url.protocol !== 'http:' ||
    url.hostname !== 'commons.wikimedia.org' ||
    !url.pathname.startsWith(wikidataImagePrefix)
  ) {
    return undefined;
  }
  const filename = decodeURIComponent(url.pathname.slice(wikidataImagePrefix.length));
  return filename && filename.length <= 255 && !filename.includes('/') ? filename : undefined;
};

const getPlainText = (value: string | undefined): string | undefined => {
  if (!value) return undefined;
  const text = parseHtml(`<div>${value}</div>`).body.textContent?.trim();
  return text || undefined;
};

const getWikidataImage = async (musicBrainzArtistId: string): Promise<string | undefined> => {
  const query = `SELECT ?item (SAMPLE(?image) AS ?image) WHERE {
    ?item wdt:P434 "${musicBrainzArtistId}".
    OPTIONAL { ?item wdt:P18 ?image. }
  } GROUP BY ?item LIMIT 2`;
  const url = new URL('https://query.wikidata.org/sparql');
  url.search = new URLSearchParams({ query, format: 'json' }).toString();
  const response = await fetchJson<WikidataResponse>(url.toString(), {
    headers: {
      accept: 'application/sparql-results+json',
      'user-agent': userAgent,
    },
  });
  const bindings = response.results?.bindings ?? [];
  if (bindings.length !== 1) return undefined;
  return getImageFilename(bindings[0].image?.value);
};

const getCommonsPhoto = async (filename: string): Promise<ArtistMediaAsset | undefined> => {
  const url = new URL('https://commons.wikimedia.org/w/api.php');
  url.search = new URLSearchParams({
    action: 'query',
    format: 'json',
    formatversion: '2',
    prop: 'imageinfo',
    iiprop: 'url|extmetadata',
    iiurlwidth: '640',
    titles: `File:${filename}`,
  }).toString();
  const response = await fetchJson<CommonsResponse>(url.toString(), {
    headers: { 'user-agent': userAgent },
  });
  const image = response.query?.pages?.[0]?.imageinfo?.[0];
  const sourceUrl = image?.thumburl;
  const sourcePageUrl = image?.descriptionurl;
  if (!sourceUrl || !sourcePageUrl || !URL.canParse(sourceUrl) || !URL.canParse(sourcePageUrl)) {
    return undefined;
  }
  if (
    !['https://upload.wikimedia.org', 'https://thumb.wikimedia.org'].includes(
      new URL(sourceUrl).origin
    ) ||
    new URL(sourcePageUrl).origin !== 'https://commons.wikimedia.org'
  ) {
    return undefined;
  }
  const fetchedImage = await fetchArtistImage(
    sourceUrl,
    sourcePageUrl,
    ['https://upload.wikimedia.org', 'https://thumb.wikimedia.org'],
    '/wikipedia/commons/thumb/'
  );
  const metadata = image.extmetadata;
  const author = getPlainText(metadata?.Artist?.value ?? metadata?.Credit?.value);
  const licenseName = getPlainText(metadata?.LicenseShortName?.value);
  const licenseUrl = metadata?.LicenseUrl?.value;
  return {
    ...fetchedImage,
    ...(author ? { author } : {}),
    ...(licenseName ? { licenseName } : {}),
    ...(licenseUrl && /^https:\/\//i.test(licenseUrl) ? { licenseUrl } : {}),
  };
};

export const wikimediaArtistMedia = async (
  songInfo: SongInfo
): Promise<ArtistMedia | undefined> => {
  const musicBrainzArtistId = songInfo.musicBrainzArtistId;
  if (!musicBrainzArtistId || !/^[a-f\d-]{36}$/i.test(musicBrainzArtistId)) return undefined;
  try {
    const filename = await getWikidataImage(musicBrainzArtistId);
    if (!filename) return undefined;
    const photo = await getCommonsPhoto(filename);
    return photo ? { photo } : undefined;
  } catch (error: unknown) {
    if (error instanceof ProviderRequestError) throw error;
    throw new ProviderRequestError('Wikimedia artist photo lookup failed');
  }
};
