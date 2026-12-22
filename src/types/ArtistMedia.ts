export interface ArtistMediaAsset {
  sourceUrl: string;
  sourcePageUrl: string;
  bytes: Uint8Array;
  contentType: 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif';
  author?: string;
  licenseName?: string;
  licenseUrl?: string;
}

export interface ArtistMedia {
  logo?: ArtistMediaAsset;
  photo?: ArtistMediaAsset;
  bandId?: string;
  bandUrl?: string;
}
