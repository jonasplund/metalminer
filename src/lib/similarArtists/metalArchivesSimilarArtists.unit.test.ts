import assert from 'node:assert/strict';
import { test } from 'node:test';
import { metalArchivesClient } from '../clients/metalArchivesClient';
import { metalArchivesSimilarArtists } from './metalArchivesSimilarArtists';

const createSearchResponse = (aaData: string[][]) => ({
  error: '',
  iTotalDisplayRecords: aaData.length,
  iTotalRecords: aaData.length,
  sEcho: 0,
  aaData,
});

test('falls back to artist search when the indexed album title is abbreviated', async ({
  mock,
}) => {
  const searchAlbums = mock.method(metalArchivesClient, 'searchAlbums', async (album: string) =>
    createSearchResponse([
      [
        '<a href="/bands/Symphony_X/371">Symphony X</a>',
        '<a href="/albums/371">The New Mythology Suite</a>',
      ],
    ])
  );
  const getRecommendations = mock.method(metalArchivesClient, 'getRecommendations', async () =>
    [
      '<a href="/bands/Haken/100">Haken</a>',
      '<a href="/bands/Leprous/200">Leprous</a>',
      '<a href="/bands/Symphony_X/371">see more</a>',
    ].join('')
  );

  const similarArtists = await metalArchivesSimilarArtists({
    artist: 'Symphony X',
    album: 'V',
    title: '07 - On The Breath Of Poseidon',
  });

  assert.deepEqual(
    searchAlbums.mock.calls.map((call) => call.arguments),
    [
      ['V', 'Symphony X'],
      ['', 'Symphony X'],
    ]
  );
  assert.deepEqual(
    getRecommendations.mock.calls.map((call) => call.arguments),
    [['371']]
  );
  assert.deepEqual(similarArtists, ['Haken', 'Leprous']);
});
