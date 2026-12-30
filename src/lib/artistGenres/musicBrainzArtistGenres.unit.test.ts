import assert from 'node:assert/strict';
import { test } from 'node:test';
import { musicBrainzClient } from '../clients/musicBrainzClient';
import { musicBrainzArtistGenres } from './musicBrainzArtistGenres';

const artistId = '12345678-1234-1234-1234-123456789abc';
const song = { artist: 'Example Band', album: 'Example Album', title: 'Example Song' };

test('looks up artist genres by a confirmed MusicBrainz ID', async ({ mock }) => {
  const lookup = mock.method(musicBrainzClient, 'lookupArtist', async () => ({
    id: artistId,
    name: 'Example Band',
    genres: [{ name: 'Doom Metal' }, { name: 'doom metal' }, { name: 'Heavy Metal' }],
  }));

  assert.deepEqual(await musicBrainzArtistGenres({ ...song, musicBrainzArtistId: artistId }), {
    matchStatus: 'matched',
    requestedArtistName: 'Example Band',
    candidates: [
      {
        artistId,
        artistName: 'Example Band',
        artistUrl: `https://musicbrainz.org/artist/${artistId}`,
        matchEvidence: 'confirmed-artist-id',
        requestedNameMatches: true,
        genres: ['Doom Metal', 'Heavy Metal'],
      },
    ],
  });
  assert.deepEqual(lookup.mock.calls[0].arguments, [artistId]);
});

test('looks up genres when a name search finds one exact artist', async ({ mock }) => {
  mock.method(musicBrainzClient, 'searchArtists', async () => ({
    artists: [{ id: artistId, name: 'Example Band', score: '100' }],
  }));
  mock.method(musicBrainzClient, 'lookupArtist', async () => ({
    id: artistId,
    name: 'Example Band',
    genres: [{ name: 'Progressive Metal' }],
  }));

  assert.deepEqual(await musicBrainzArtistGenres(song), {
    matchStatus: 'matched',
    requestedArtistName: 'Example Band',
    candidates: [
      {
        artistId,
        artistName: 'Example Band',
        artistUrl: `https://musicbrainz.org/artist/${artistId}`,
        score: 100,
        matchEvidence: 'exact-artist-name',
        requestedNameMatches: true,
        genres: ['Progressive Metal'],
      },
    ],
  });
});

test('returns exact-name artist candidates as ambiguous without fetching genres', async ({
  mock,
}) => {
  mock.method(musicBrainzClient, 'searchArtists', async () => ({
    artists: [
      { id: artistId, name: 'Example Band', score: '100', disambiguation: 'Swedish band' },
      { id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', name: 'Example Band', score: '100' },
      { id: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', name: 'Example Band Tribute', score: '90' },
    ],
  }));
  const lookup = mock.method(musicBrainzClient, 'lookupArtist', async () => ({
    id: artistId,
    name: 'Example Band',
  }));

  const result = await musicBrainzArtistGenres(song);
  assert.equal(result?.matchStatus, 'ambiguous');
  assert.deepEqual(
    result?.candidates.map(({ artistId: candidateId }) => candidateId),
    [artistId, 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa']
  );
  assert.equal(lookup.mock.callCount(), 0);
});

test('rejects malformed MusicBrainz artist IDs', async () => {
  await assert.rejects(
    musicBrainzArtistGenres({ ...song, musicBrainzArtistId: 'not-an-mbid' }),
    /Invalid MusicBrainz artist ID/
  );
});
