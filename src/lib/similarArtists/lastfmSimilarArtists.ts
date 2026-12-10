import { SongInfo } from '../../types/SongInfo';
import { lastfmClient } from '../clients/lastfmClient';

export const lastfmSimilarArtists = async (
  songInfo: SongInfo,
  apiKey: string
): Promise<string[] | undefined> => {
  if (!songInfo || !songInfo.artist) {
    return;
  }
  const response = await lastfmClient.getSimilarArtists(songInfo.artist, apiKey);
  if (response.error) {
    return;
  }
  const artists = response.similarartists.artist;
  return artists
    .filter((artist) => artist.name && parseFloat(artist.match) > 0.5)
    .map((artist) => artist.name);
};
