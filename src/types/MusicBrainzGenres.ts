export type MusicBrainzGenreMatchStatus =
  'matched' | 'ambiguous' | 'no-match' | 'missing-artist-id';

export interface MusicBrainzArtistGenreCandidate {
  artistId: string;
  artistName: string;
  artistUrl: string;
  disambiguation?: string;
  score?: number;
  matchEvidence: 'confirmed-artist-id' | 'exact-artist-name';
  requestedNameMatches: boolean;
  genres?: string[];
}

export interface MusicBrainzArtistGenreLookup {
  matchStatus: MusicBrainzGenreMatchStatus;
  requestedArtistName: string;
  candidates: MusicBrainzArtistGenreCandidate[];
}

export interface MusicBrainzReleaseGroupCandidate {
  releaseGroupId: string;
  title: string;
  releaseGroupUrl: string;
  disambiguation?: string;
  firstReleaseDate?: string;
  primaryType?: string;
  score?: number;
  artistCreditIds: string[];
  artistCreditNames: string[];
  artistIdMatches: boolean;
  exactTitleMatches: boolean;
  genres?: string[];
}

export interface MusicBrainzReleaseGroupGenreLookup {
  matchStatus: MusicBrainzGenreMatchStatus;
  artistId?: string;
  requestedAlbumTitle: string;
  candidates: MusicBrainzReleaseGroupCandidate[];
}
