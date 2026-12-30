import { ArtistMedia } from '../../types/ArtistMedia';
import { SongInfo } from '../../types/SongInfo';
import {
  findMetalArchivesBandId,
  findMetalArchivesBandUrl,
  metalArchivesClient,
} from '../clients/metalArchivesClient';
import { parseHtml } from '../parseHtml';
import { fetchArtistImage } from './fetchArtistImage';

const metalArchivesOrigin = 'https://www.metal-archives.com';

const getImageUrl = (document: Document, selector: string): string | undefined => {
  const source = document.querySelector(selector)?.getAttribute('src');
  if (!source || !URL.canParse(source, metalArchivesOrigin)) return undefined;
  const url = new URL(source, metalArchivesOrigin);
  if (
    url.protocol !== 'https:' ||
    (url.hostname !== 'www.metal-archives.com' && url.hostname !== 'metal-archives.com') ||
    !url.pathname.startsWith('/images/')
  ) {
    return undefined;
  }
  return url.toString();
};

export const metalArchivesArtistMedia = async (
  songInfo: SongInfo
): Promise<ArtistMedia | undefined> => {
  const search = await metalArchivesClient.searchAlbums(songInfo.album, songInfo.artist);
  const bandId = findMetalArchivesBandId(search.aaData, songInfo.artist, songInfo.album);
  if (!bandId) return undefined;
  const bandUrl = findMetalArchivesBandUrl(search.aaData, bandId);
  if (!bandUrl) return undefined;
  const page = parseHtml(await metalArchivesClient.getBandPageHtml(bandUrl));
  const logoUrl = getImageUrl(page, '#logo img');
  const photoUrl = getImageUrl(page, '#photo img');
  const [logo, photo] = await Promise.all([
    logoUrl
      ? fetchArtistImage(logoUrl, bandUrl, new URL(logoUrl).origin, '/images/')
      : undefined,
    photoUrl
      ? fetchArtistImage(photoUrl, bandUrl, new URL(photoUrl).origin, '/images/')
      : undefined,
  ]);
  return {
    bandId,
    bandUrl,
    ...(logo ? { logo } : {}),
    ...(photo ? { photo } : {}),
  };
};
