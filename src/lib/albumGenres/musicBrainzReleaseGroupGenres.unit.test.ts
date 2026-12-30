import assert from 'node:assert/strict';
import { test } from 'node:test';
import { musicBrainzClient } from '../clients/musicBrainzClient';
import { musicBrainzReleaseGroupGenres } from './musicBrainzReleaseGroupGenres';

const artistId = '12345678-1234-1234-1234-123456789abc';
const releaseGroupId = '87654321-4321-4321-4321-cba987654321';
const song = {
  artist: 'Example Band',
  album: 'Example Album',
  title: 'Example Song',
  musicBrainzArtistId: artistId,
};

const releaseGroup = (id: string, title: string, creditedArtistId: string, score: string) => ({
  id,
  title,
  score,
  'first-release-date': '2020',
  'primary-type': 'Album',
  'artist-credit': [{ artist: { id: creditedArtistId, name: 'Example Band' } }],
});

test('returns release-group genres and retains candidate match evidence', async ({ mock }) => {
  mock.method(musicBrainzClient, 'searchReleaseGroups', async () => ({
    'release-groups': [
      releaseGroup(releaseGroupId, 'Example Album', artistId, '100'),
      releaseGroup(
        'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
        'Example Album',
        'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
        '96'
      ),
    ],
  }));
  mock.method(musicBrainzClient, 'lookupReleaseGroup', async () => ({
    id: releaseGroupId,
    title: 'Example Album',
    genres: [{ name: 'Power Metal' }],
  }));

  assert.deepEqual(await musicBrainzReleaseGroupGenres(song), {
    matchStatus: 'matched',
    artistId,
    requestedAlbumTitle: 'Example Album',
    candidates: [
      {
        releaseGroupId,
        title: 'Example Album',
        releaseGroupUrl: `https://musicbrainz.org/release-group/${releaseGroupId}`,
        firstReleaseDate: '2020',
        primaryType: 'Album',
        score: 100,
        artistCreditIds: [artistId],
        artistCreditNames: ['Example Band'],
        artistIdMatches: true,
        exactTitleMatches: true,
        genres: ['Power Metal'],
      },
      {
        releaseGroupId: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
        title: 'Example Album',
        releaseGroupUrl:
          'https://musicbrainz.org/release-group/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
        firstReleaseDate: '2020',
        primaryType: 'Album',
        score: 96,
        artistCreditIds: ['bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'],
        artistCreditNames: ['Example Band'],
        artistIdMatches: false,
        exactTitleMatches: true,
      },
    ],
  });
});

test('reports ambiguous same-artist exact titles without choosing a release group', async ({
  mock,
}) => {
  mock.method(musicBrainzClient, 'searchReleaseGroups', async () => ({
    'release-groups': [
      releaseGroup(releaseGroupId, 'Example Album', artistId, '100'),
      releaseGroup('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Example Album', artistId, '98'),
    ],
  }));
  const lookup = mock.method(musicBrainzClient, 'lookupReleaseGroup', async () => ({
    id: releaseGroupId,
    title: 'Example Album',
  }));

  const result = await musicBrainzReleaseGroupGenres(song);
  assert.equal(result?.matchStatus, 'ambiguous');
  assert.equal(result?.candidates.length, 2);
  assert.equal(
    result?.candidates.every(
      ({ artistIdMatches, exactTitleMatches }) => artistIdMatches && exactTitleMatches
    ),
    true
  );
  assert.equal(lookup.mock.callCount(), 0);
});

test('returns no-match evidence when no release group has the exact title', async ({ mock }) => {
  mock.method(musicBrainzClient, 'searchReleaseGroups', async () => ({
    'release-groups': [releaseGroup(releaseGroupId, 'Example Album: Deluxe', artistId, '91')],
  }));
  const lookup = mock.method(musicBrainzClient, 'lookupReleaseGroup', async () => ({
    id: releaseGroupId,
    title: 'Example Album: Deluxe',
  }));

  const result = await musicBrainzReleaseGroupGenres(song);
  assert.equal(result?.matchStatus, 'no-match');
  assert.equal(result?.candidates[0].artistIdMatches, true);
  assert.equal(result?.candidates[0].exactTitleMatches, false);
  assert.equal(lookup.mock.callCount(), 0);
});

test('does not search release groups without a confirmed artist MBID', async ({ mock }) => {
  const search = mock.method(musicBrainzClient, 'searchReleaseGroups', async () => ({
    'release-groups': [],
  }));

  assert.deepEqual(
    await musicBrainzReleaseGroupGenres({ ...song, musicBrainzArtistId: undefined }),
    {
      matchStatus: 'missing-artist-id',
      requestedAlbumTitle: 'Example Album',
      candidates: [],
    }
  );
  assert.equal(search.mock.callCount(), 0);
});
