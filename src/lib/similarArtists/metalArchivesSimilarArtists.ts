import { DataFetcher } from '../../types/DataFetcher';
import {
  findMetalArchivesBandId,
  getMetalArchivesBandLinks,
  metalArchivesClient,
} from '../clients/metalArchivesClient';
import { parseHtml } from '../parseHtml';

export const metalArchivesSimilarArtists: DataFetcher<string[]> = async (songInfo) => {
  if (!songInfo || !songInfo.artist || !songInfo.album) {
    return;
  }
  const albumSearchResult = await metalArchivesClient.searchAlbums(songInfo.album, songInfo.artist);
  let bandId = findMetalArchivesBandId(albumSearchResult.aaData, songInfo.artist, songInfo.album);
  if (!bandId) {
    const artistSearchResult = await metalArchivesClient.searchAlbums('', songInfo.artist);
    bandId = findMetalArchivesBandId(artistSearchResult.aaData, songInfo.artist);
  }
  if (!bandId) {
    return;
  }
  const similarArtistsSearchResult = await metalArchivesClient.getRecommendations(bandId);
  const links = getMetalArchivesBandLinks(parseHtml(similarArtistsSearchResult)).filter(
    ({ id }) => id !== bandId
  );
  const names = [...new Set(links.map(({ name }) => name))];
  return names.length ? names : undefined;
};
