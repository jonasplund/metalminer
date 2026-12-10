import { fetchString } from '../fetcher/fetchString';

const baseUrl = 'https://www.songlyrics.com';

const encodeSlug = (value: string): string => encodeURIComponent(value.toLowerCase().replace(/ /g, '-'));

export const songLyricsClient = {
  getLyricsHtml: (artist: string, title: string): Promise<string> => {
    const artistSlug = encodeSlug(artist);
    const titleSlug = encodeSlug(title.replace(/^[0-9]{2,3} - /, ''));
    return fetchString(`${baseUrl}/${artistSlug}/${titleSlug}-lyrics`);
  },
};
