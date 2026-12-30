export interface ProviderFailure {
  provider: string;
  message: string;
}

export interface ConfigObject {
  onProviderError?: (failure: ProviderFailure) => void | Promise<void>;
  remotesEnabled: {
    google: boolean;
    lastfm: boolean;
    metalArchives: boolean;
    musicBrainz?: boolean;
    lrclib?: boolean;
    setlistfm: boolean;
    songLyrics: boolean;
    wikipedia: boolean;
    youtube: boolean;
  };
  lastfm?: {
    apiKey: string;
  };
  setlistfm?: {
    apiKey: string;
  };
  youtube?: {
    googleApiKey: string;
  };
}
