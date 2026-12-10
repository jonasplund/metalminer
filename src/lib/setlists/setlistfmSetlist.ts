import { SongInfo } from '../../types/SongInfo';
import { setlistfmClient } from '../clients/setlistfmClient';

export const setlistfmSetlist = async (
  songInfo: SongInfo,
  apiKey: string
): Promise<string[] | undefined> => {
  if (!songInfo || !songInfo.artist) {
    return;
  }
  const searchArtistResponse = await setlistfmClient.searchArtists(songInfo.artist, apiKey);

  if (!searchArtistResponse.artist) {
    return;
  }
  const artistLower = songInfo.artist.toLocaleLowerCase();
  const artist = searchArtistResponse.artist.find(
    (item) => item.name.toLowerCase() === artistLower
  );
  if (!artist) {
    return;
  }
  const mbid = artist.mbid;

  const searchSetlistResponse = await setlistfmClient.searchSetlist(mbid, apiKey);
  if (!searchSetlistResponse.setlist) {
    return;
  }
  const setlist = searchSetlistResponse.setlist.find((x) => x.sets?.set?.some((y) => y.song?.length));
  if (!setlist) {
    return;
  }
  return setlist.sets.set.flatMap((set) => (set.song ?? []).map((song) => song.name));
};
