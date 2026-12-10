import { SongInfo } from '../../types/SongInfo';
import { lastfmClient } from '../clients/lastfmClient';
import { ProviderRequestError } from '../fetcher/providerRequestError';

export const lastfmSimilarArtists = async (
  songInfo: SongInfo,
  apiKey: string
): Promise<string[] | undefined> => {
  if (!songInfo || !songInfo.artist) {
    return;
  }
  const response = await lastfmClient.getSimilarArtists(songInfo.artist, apiKey);
  if (response.error) {
    const errorCode = Number(response.error);
    throw new ProviderRequestError(
      Number.isInteger(errorCode) ? `Last.fm returned API error ${errorCode}` : 'Last.fm returned an API error'
    );
  }
  const artists = response.similarartists.artist;
  return artists
    .filter((artist) => artist.name && parseFloat(artist.match) > 0.5)
    .map((artist) => artist.name);
};
