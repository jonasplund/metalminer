import assert from 'node:assert/strict';
import { test } from 'node:test';
import { metalminer } from '../index';
import { musicBrainzClient } from './clients/musicBrainzClient';

const artistId = '12345678-1234-1234-1234-123456789abc';
const releaseGroupId = '87654321-4321-4321-4321-cba987654321';

test('exposes MusicBrainz artist and release-group genres with the provider name', async ({
  mock,
}) => {
  mock.method(musicBrainzClient, 'lookupArtist', async () => ({
    id: artistId,
    name: 'Example Band',
    genres: [{ name: 'Black Metal' }],
  }));
  mock.method(musicBrainzClient, 'searchReleaseGroups', async () => ({
    'release-groups': [
      {
        id: releaseGroupId,
        title: 'Example Album',
        score: 100,
        'artist-credit': [{ artist: { id: artistId, name: 'Example Band' } }],
      },
    ],
  }));
  mock.method(musicBrainzClient, 'lookupReleaseGroup', async () => ({
    id: releaseGroupId,
    title: 'Example Album',
    genres: [{ name: 'Doom Metal' }],
  }));
  const miner = metalminer({
    remotesEnabled: {
      google: false,
      lastfm: false,
      metalArchives: false,
      setlistfm: false,
      songLyrics: false,
      wikipedia: false,
      youtube: false,
    },
  });
  const songInfo = {
    artist: 'Example Band',
    album: 'Example Album',
    title: 'Example Song',
    musicBrainzArtistId: artistId,
  };

  assert.deepEqual(await miner.getMusicBrainzArtistGenres(songInfo), [
    {
      name: 'MusicBrainz',
      data: {
        matchStatus: 'matched',
        requestedArtistName: 'Example Band',
        candidates: [
          {
            artistId,
            artistName: 'Example Band',
            artistUrl: `https://musicbrainz.org/artist/${artistId}`,
            matchEvidence: 'confirmed-artist-id',
            requestedNameMatches: true,
            genres: ['Black Metal'],
          },
        ],
      },
    },
  ]);
  assert.deepEqual(await miner.getMusicBrainzReleaseGroupGenres(songInfo), [
    {
      name: 'MusicBrainz',
      data: {
        matchStatus: 'matched',
        artistId,
        requestedAlbumTitle: 'Example Album',
        candidates: [
          {
            releaseGroupId,
            title: 'Example Album',
            releaseGroupUrl: `https://musicbrainz.org/release-group/${releaseGroupId}`,
            score: 100,
            artistCreditIds: [artistId],
            artistCreditNames: ['Example Band'],
            artistIdMatches: true,
            exactTitleMatches: true,
            genres: ['Doom Metal'],
          },
        ],
      },
    },
  ]);
});

test('can disable the MusicBrainz genre lookups', async ({ mock }) => {
  const lookup = mock.method(musicBrainzClient, 'lookupArtist', async () => ({
    id: artistId,
    name: 'Example Band',
  }));
  const miner = metalminer({
    remotesEnabled: {
      google: false,
      lastfm: false,
      metalArchives: false,
      musicBrainz: false,
      setlistfm: false,
      songLyrics: false,
      wikipedia: false,
      youtube: false,
    },
  });

  assert.deepEqual(
    await miner.getMusicBrainzArtistGenres({
      artist: 'Example Band',
      album: 'Example Album',
      title: 'Example Song',
      musicBrainzArtistId: artistId,
    }),
    []
  );
  assert.equal(lookup.mock.callCount(), 0);
});
