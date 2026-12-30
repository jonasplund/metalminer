import { ArtistGenres } from '../../types/ArtistGenres';
import { DataFetcher } from '../../types/DataFetcher';
import {
  findMetalArchivesBandUrl,
  getMetalArchivesBandLinks,
  metalArchivesClient,
  stripAlbumEdition,
} from '../clients/metalArchivesClient';
import { parseHtml } from '../parseHtml';

const getGenres = (document: Document): string[] => {
  const genreLabel = [...document.querySelectorAll('#band_stats dt')].find(
    (label) => label.textContent?.trim().replace(/:$/, '').toLowerCase() === 'genre'
  );
  const value = genreLabel?.nextElementSibling;
  const genre = value?.tagName === 'DD' ? value.textContent?.trim() : undefined;
  return genre ? [genre] : [];
};

const normalizeLabel = (label: string): string =>
  label.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();

const findBandMatch = (
  rows: string[][] | undefined,
  artist: string,
  album: string
): { bandName: string; bandId: string } | undefined => {
  if (!rows?.length) return;

  const expectedArtist = normalizeLabel(artist);
  const expectedAlbums = new Set([
    normalizeLabel(album),
    normalizeLabel(stripAlbumEdition(album)),
  ]);
  const template = parseHtml('').createElement('template');
  const matches = new Map<string, string>();

  for (const [artistMarkup, albumMarkup] of rows) {
    if (!artistMarkup || !albumMarkup) continue;

    template.innerHTML = artistMarkup;
    const bands = getMetalArchivesBandLinks(template.content).filter(
      (band) => normalizeLabel(band.name) === expectedArtist
    );
    if (!bands.length) continue;

    template.innerHTML = albumMarkup;
    const release = normalizeLabel(template.content.textContent ?? '');
    if (!expectedAlbums.has(release)) continue;

    for (const band of bands) matches.set(band.id, band.name);
  }

  if (matches.size !== 1) return;
  const [[bandId, bandName]] = matches;
  return { bandName, bandId };
};

export const metalArchivesArtistGenres: DataFetcher<ArtistGenres> = async (songInfo) => {
  if (!songInfo.artist || !songInfo.album) return;

  const search = await metalArchivesClient.searchAlbums(songInfo.album, songInfo.artist);
  const match = findBandMatch(search.aaData, songInfo.artist, songInfo.album);
  if (!match) return;
  const { bandName, bandId } = match;
  const bandUrl = findMetalArchivesBandUrl(search.aaData, bandId);
  if (!bandUrl) return;

  const page = parseHtml(await metalArchivesClient.getBandPageHtml(bandUrl));
  return { bandName, bandId, bandUrl, genres: getGenres(page) };
};
