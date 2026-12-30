export interface MusicBrainzGenre {
  name: string;
}

export interface MusicBrainzArtist {
  id: string;
  name: string;
  disambiguation?: string;
  genres?: MusicBrainzGenre[];
}

export interface MusicBrainzArtistSearchResult extends MusicBrainzArtist {
  score?: string | number;
}

export interface MusicBrainzArtistSearchResponse {
  artists?: MusicBrainzArtistSearchResult[];
}

export interface MusicBrainzArtistCredit {
  artist?: {
    id?: string;
    name?: string;
  };
}

export interface MusicBrainzReleaseGroup {
  id: string;
  title: string;
  score?: string | number;
  disambiguation?: string;
  'first-release-date'?: string;
  'primary-type'?: string;
  'artist-credit'?: MusicBrainzArtistCredit[];
  genres?: MusicBrainzGenre[];
}

export interface MusicBrainzReleaseGroupSearchResponse {
  'release-groups'?: MusicBrainzReleaseGroup[];
}
