import { DataFetcher } from '../../types/DataFetcher';
import { getMetalArchivesBandId, metalArchivesClient } from '../clients/metalArchivesClient';

export const metalArchivesSimilarArtists: DataFetcher<string[]> = async (songInfo) => {
  if (!songInfo || !songInfo.artist || !songInfo.album) {
    return;
  }
  const albumSearchResult = await metalArchivesClient.searchAlbums(songInfo.album, songInfo.artist);
  if (albumSearchResult.iTotalDisplayRecords < 1) {
    return;
  }
  const bandId = getMetalArchivesBandId(albumSearchResult.aaData[0]?.[0]);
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
