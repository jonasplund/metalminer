import { DataFetcher } from '../../types/DataFetcher';
import {
  MusicBrainzArtistGenreCandidate,
  MusicBrainzArtistGenreLookup,
} from '../../types/MusicBrainzGenres';
import { MusicBrainzArtistSearchResult } from '../../types/musicBrainz';
import { musicBrainzClient } from '../clients/musicBrainzClient';
import { ProviderRequestError } from '../fetcher/providerRequestError';

const artistIdPattern = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i;

const normalizeName = (name: string): string =>
  name.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();

const getScore = (score: string | number | undefined): number | undefined => {
  if (score === undefined) return;
  const parsedScore = typeof score === 'number' ? score : Number(score);
  return Number.isFinite(parsedScore) ? parsedScore : undefined;
};

const getGenreNames = (genres: { name: string }[] | undefined): string[] => {
  const seen = new Set<string>();
  return (genres ?? []).flatMap(({ name }) => {
    const genre = name.trim();
    const normalized = normalizeName(genre);
    if (!genre || seen.has(normalized)) return [];
    seen.add(normalized);
    return [genre];
  });
};

const getCandidate = (
  candidate: MusicBrainzArtistSearchResult,
  requestedArtistName: string
): MusicBrainzArtistGenreCandidate => ({
  artistId: candidate.id,
  artistName: candidate.name,
  artistUrl: `https://musicbrainz.org/artist/${candidate.id}`,
  ...(candidate.disambiguation ? { disambiguation: candidate.disambiguation } : {}),
  ...(getScore(candidate.score) !== undefined ? { score: getScore(candidate.score) } : {}),
  matchEvidence: 'exact-artist-name',
  requestedNameMatches: normalizeName(candidate.name) === normalizeName(requestedArtistName),
});

export const musicBrainzArtistGenres: DataFetcher<MusicBrainzArtistGenreLookup> = async (
  songInfo
) => {
  if (!songInfo.artist.trim()) return;

  const requestedArtistName = songInfo.artist.trim();
  const artistId = songInfo.musicBrainzArtistId?.trim();
  if (artistId) {
    if (!artistIdPattern.test(artistId)) {
      throw new ProviderRequestError('Invalid MusicBrainz artist ID');
    }
    const artist = await musicBrainzClient.lookupArtist(artistId);
    if (artist.id !== artistId) {
      throw new ProviderRequestError('MusicBrainz returned a different artist than requested');
    }
    const candidate: MusicBrainzArtistGenreCandidate = {
      artistId: artist.id,
      artistName: artist.name,
      artistUrl: `https://musicbrainz.org/artist/${artist.id}`,
      ...(artist.disambiguation ? { disambiguation: artist.disambiguation } : {}),
      matchEvidence: 'confirmed-artist-id',
      requestedNameMatches: normalizeName(artist.name) === normalizeName(requestedArtistName),
      genres: getGenreNames(artist.genres),
    };
    return { matchStatus: 'matched', requestedArtistName, candidates: [candidate] };
  }

  const search = await musicBrainzClient.searchArtists(requestedArtistName);
  const candidates = (search.artists ?? [])
    .filter((candidate) => normalizeName(candidate.name) === normalizeName(requestedArtistName))
    .map((candidate) => getCandidate(candidate, requestedArtistName));

  if (candidates.length !== 1) {
    return {
      matchStatus: candidates.length > 1 ? 'ambiguous' : 'no-match',
      requestedArtistName,
      candidates,
    };
  }

  const [candidate] = candidates;
  const artist = await musicBrainzClient.lookupArtist(candidate.artistId);
  if (artist.id !== candidate.artistId) {
    throw new ProviderRequestError('MusicBrainz returned a different artist than requested');
  }
  return {
    matchStatus: 'matched',
    requestedArtistName,
    candidates: [{ ...candidate, genres: getGenreNames(artist.genres) }],
  };
};
