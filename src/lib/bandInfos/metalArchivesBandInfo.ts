import { DataFetcher } from '../../types/DataFetcher';
import { getMetalArchivesBandId, metalArchivesClient } from '../clients/metalArchivesClient';
import { sanitizeHtml } from '../sanitizeHtml';

export const metalArchivesBandInfo: DataFetcher<string> = async (songInfo) => {
  if (!songInfo || !songInfo.album || !songInfo.artist) {
    return;
  }
  const searchResult = await metalArchivesClient.searchAlbums(songInfo.album, songInfo.artist);
  const bandId = getMetalArchivesBandId(searchResult.aaData?.[0]?.[0]);
  if (!bandId) {
    return;
  }
  const bandInfo = await metalArchivesClient.getBandInfo(bandId);
  return bandInfo ? sanitizeHtml(bandInfo) : undefined;
};
