import { validateConfig } from './lib/config';
import { getBandInfo } from './lib/getBandInfo';
import { getArtistGenres } from './lib/getArtistGenres';
import { getArtistMedia } from './lib/getArtistMedia';
import { getLyrics } from './lib/getLyrics';
import { getSetlist } from './lib/getSetlist';
import { getSimilarArtists } from './lib/getSimilarArtists';
import { getVideo } from './lib/getVideo';
import { ConfigObject } from './types/ConfigObject';

export type { ProviderFailure } from './types/ConfigObject';
export type { ArtistMedia, ArtistMediaAsset } from './types/ArtistMedia';
export type { ArtistGenres } from './types/ArtistGenres';

export const metalminer = (settings: ConfigObject) => {
  validateConfig(settings);
  const instanceSettings: ConfigObject = {
    onProviderError: settings.onProviderError,
    remotesEnabled: { ...settings.remotesEnabled },
    lastfm: settings.lastfm && { ...settings.lastfm },
    setlistfm: settings.setlistfm && { ...settings.setlistfm },
    youtube: settings.youtube && { ...settings.youtube },
  };
  return {
    getLyrics: getLyrics(instanceSettings),
    getBandInfo: getBandInfo(instanceSettings),
    getArtistMedia: getArtistMedia(instanceSettings),
    getArtistGenres: getArtistGenres(instanceSettings),
    getSimilarArtists: getSimilarArtists(instanceSettings),
    getVideo: getVideo(instanceSettings),
    getSetlist: getSetlist(instanceSettings),
  };
};
