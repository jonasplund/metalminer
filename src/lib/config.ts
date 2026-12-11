import { ConfigObject } from '../types/ConfigObject';

export const isYouTubeEnabled = (remotes: ConfigObject['remotesEnabled']): boolean =>
  remotes.google && remotes.youtube;

export const validateConfig = (settings: ConfigObject): void => {
  if (!settings?.remotesEnabled) {
    throw new Error('Missing config for metalminer');
  }

  const getErrorString = (remoteName: string, propertyName: string): string =>
    `${remoteName} config error: Missing config for ${propertyName}. Disable the remote ${remoteName} or provide the settings`;

  if (settings.remotesEnabled.lastfm && !settings.lastfm?.apiKey) {
    throw new Error(getErrorString('lastfm', 'apiKey'));
  }
  if (settings.remotesEnabled.setlistfm && !settings.setlistfm?.apiKey) {
    throw new Error(getErrorString('setlistfm', 'apiKey'));
  }
  if (isYouTubeEnabled(settings.remotesEnabled) && !settings.youtube?.googleApiKey) {
    throw new Error(getErrorString('youtube', 'googleApiKey'));
  }
};
