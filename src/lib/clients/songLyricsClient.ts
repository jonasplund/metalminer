import { fetchString } from '../fetcher/fetchString';
import { ProviderRequestError } from '../fetcher/providerRequestError';

const baseUrl = 'https://www.songlyrics.com';
const combiningMarks = new RegExp('\\p{M}+', 'gu');
const slugSeparators = new RegExp('[^\\p{L}\\p{N}]+', 'gu');

const encodeSlug = (value: string): string => encodeURIComponent(value.toLowerCase().replace(/ /g, '-'));

const encodeCatalogSlug = (value: string): string =>
  encodeURIComponent(value
    .normalize('NFKD')
    .toLowerCase()
    .replace(combiningMarks, '')
    .replace(/['’/]/g, '')
    .replace(slugSeparators, '-')
    .replace(/^-|-$/g, ''));

export const songLyricsClient = {
  getLyricsHtml: async (artist: string, title: string): Promise<string> => {
    const artistSlug = encodeSlug(artist);
    const trackTitle = title.replace(/^[0-9]{2,3} - /, '');
    const titleSlug = encodeSlug(trackTitle);

    try {
      return await fetchString(`${baseUrl}/${artistSlug}/${titleSlug}-lyrics`);
    } catch (error: unknown) {
      if (!(error instanceof ProviderRequestError) || error.status !== 404) {
        throw error;
      }

      const alternateArtist = encodeCatalogSlug(artist);
      const alternateTitle = encodeCatalogSlug(trackTitle);
      if (
        !alternateArtist ||
        !alternateTitle ||
        (alternateArtist === artistSlug && alternateTitle === titleSlug)
      ) {
        throw error;
      }

      return fetchString(`${baseUrl}/${alternateArtist}/${alternateTitle}-lyrics`);
    }
  },
};
