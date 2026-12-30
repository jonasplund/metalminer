import { DataFetcher } from '../../types/DataFetcher';
import {
  MusicBrainzGenreMatchStatus,
  MusicBrainzReleaseGroupCandidate,
  MusicBrainzReleaseGroupGenreLookup,
} from '../../types/MusicBrainzGenres';
import { MusicBrainzReleaseGroup } from '../../types/musicBrainz';
import { musicBrainzClient } from '../clients/musicBrainzClient';
import { ProviderRequestError } from '../fetcher/providerRequestError';

const artistIdPattern = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i;

const normalizeTitle = (title: string): string =>
  title.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();

const getScore = (score: string | number | undefined): number | undefined => {
  if (score === undefined) return;
  const parsedScore = typeof score === 'number' ? score : Number(score);
  return Number.isFinite(parsedScore) ? parsedScore : undefined;
};

const getGenreNames = (genres: { name: string }[] | undefined): string[] => {
  const seen = new Set<string>();
  return (genres ?? []).flatMap(({ name }) => {
    const genre = name.trim();
    const normalized = normalizeTitle(genre);
    if (!genre || seen.has(normalized)) return [];
    seen.add(normalized);
    return [genre];
  });
};

const toCandidate = (
  releaseGroup: MusicBrainzReleaseGroup,
  artistId: string,
  albumTitle: string
): MusicBrainzReleaseGroupCandidate => {
  const artistCredits = releaseGroup['artist-credit'] ?? [];
  const artistCreditIds = artistCredits.flatMap(({ artist }) => (artist?.id ? [artist.id] : []));
  const artistCreditNames = artistCredits.flatMap(({ artist }) =>
    artist?.name ? [artist.name] : []
  );
  return {
    releaseGroupId: releaseGroup.id,
    title: releaseGroup.title,
    releaseGroupUrl: `https://musicbrainz.org/release-group/${releaseGroup.id}`,
    ...(releaseGroup.disambiguation ? { disambiguation: releaseGroup.disambiguation } : {}),
    ...(releaseGroup['first-release-date']
      ? { firstReleaseDate: releaseGroup['first-release-date'] }
      : {}),
    ...(releaseGroup['primary-type'] ? { primaryType: releaseGroup['primary-type'] } : {}),
    ...(getScore(releaseGroup.score) !== undefined ? { score: getScore(releaseGroup.score) } : {}),
    artistCreditIds,
    artistCreditNames,
    artistIdMatches: artistCreditIds.includes(artistId),
    exactTitleMatches: normalizeTitle(releaseGroup.title) === normalizeTitle(albumTitle),
  };
};

const getMatchStatus = (
  exactCandidates: MusicBrainzReleaseGroupCandidate[]
): MusicBrainzGenreMatchStatus => {
  if (exactCandidates.length === 0) return 'no-match';
  return exactCandidates.length === 1 ? 'matched' : 'ambiguous';
};

export const musicBrainzReleaseGroupGenres: DataFetcher<
  MusicBrainzReleaseGroupGenreLookup
> = async (songInfo) => {
  const artistId = songInfo.musicBrainzArtistId?.trim();
  const requestedAlbumTitle = songInfo.album.trim();
  if (!requestedAlbumTitle) return;
  if (!artistId) {
    return { matchStatus: 'missing-artist-id', requestedAlbumTitle, candidates: [] };
  }
  if (!artistIdPattern.test(artistId)) {
    throw new ProviderRequestError('Invalid MusicBrainz artist ID');
  }

  const search = await musicBrainzClient.searchReleaseGroups(artistId, requestedAlbumTitle);
  const candidates = (search['release-groups'] ?? []).map((candidate) =>
    toCandidate(candidate, artistId, requestedAlbumTitle)
  );
  const exactCandidates = candidates.filter(
    (candidate) => candidate.artistIdMatches && candidate.exactTitleMatches
  );
  const matchStatus = getMatchStatus(exactCandidates);
  if (matchStatus !== 'matched') {
    return { matchStatus, artistId, requestedAlbumTitle, candidates };
  }

  const [match] = exactCandidates;
  const releaseGroup = await musicBrainzClient.lookupReleaseGroup(match.releaseGroupId);
  if (releaseGroup.id !== match.releaseGroupId) {
    throw new ProviderRequestError('MusicBrainz returned a different release group than requested');
  }
  return {
    matchStatus,
    artistId,
    requestedAlbumTitle,
    candidates: candidates.map((candidate) =>
      candidate.releaseGroupId === match.releaseGroupId
        ? { ...candidate, genres: getGenreNames(releaseGroup.genres) }
        : candidate
    ),
  };
};
