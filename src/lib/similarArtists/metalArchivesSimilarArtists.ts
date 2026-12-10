import { DataFetcher } from '../../types/DataFetcher';
import { findMetalArchivesBandId, metalArchivesClient } from '../clients/metalArchivesClient';

export const metalArchivesSimilarArtists: DataFetcher<string[]> = async (songInfo) => {
  if (!songInfo || !songInfo.artist || !songInfo.album) {
    return;
  }
  const albumSearchResult = await metalArchivesClient.searchAlbums(songInfo.album, songInfo.artist);
  const bandId = findMetalArchivesBandId(albumSearchResult.aaData, songInfo.artist, songInfo.album);
  if (!bandId) {
    return;
  }
  const similarArtistsSearchResult = await metalArchivesClient.getRecommendations(bandId);
  let similarArtistMatch;
  const regex = /(?:\/bands\/)([^\/]*)(?:\/)/gi;
  const bands = [];
  while ((similarArtistMatch = regex.exec(similarArtistsSearchResult)) !== null) {
    bands.push(similarArtistMatch[1].replace(/_/gi, ' '));
  }
  if (bands.length > 0) {
    return bands.map((band) => decodeURI(band));
  }
};
