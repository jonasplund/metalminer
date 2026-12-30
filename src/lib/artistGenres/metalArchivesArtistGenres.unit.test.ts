import assert from 'node:assert/strict';
import { test } from 'node:test';
import { metalArchivesClient } from '../clients/metalArchivesClient';
import { metalArchivesArtistGenres } from './metalArchivesArtistGenres';

const song = { artist: 'Example Band', album: 'Example Album', title: 'Example Song' };

const searchRows = (bands: { id: string; album?: string }[]) =>
  bands.map(({ id, album = 'Example Album' }) => [
    `<a href="https://www.metal-archives.com/bands/Example_Band/${id}">Example Band</a>`,
    `<a href="https://www.metal-archives.com/albums/Example_Band/Example_Album/456">${album}</a>`,
  ]);

const searchResponse = (rows: string[][]) => ({
  error: '',
  iTotalRecords: rows.length,
  iTotalDisplayRecords: rows.length,
  sEcho: 1,
  aaData: rows,
});

test('returns the matched band identity and genres without requiring artwork', async ({ mock }) => {
  mock.method(metalArchivesClient, 'searchAlbums', async () =>
    searchResponse(searchRows([{ id: '123' }]))
  );
  mock.method(
    metalArchivesClient,
    'getBandPageHtml',
    async () => '<div id="band_stats"><dl><dt>Genre:</dt><dd>Black Metal</dd></dl></div>'
  );

  assert.deepEqual(await metalArchivesArtistGenres(song), {
    bandName: 'Example Band',
    bandId: '123',
    bandUrl: 'https://www.metal-archives.com/bands/Example_Band/123',
    genres: ['Black Metal'],
  });
});

test('does not choose between distinct Metal Archives bands with the same artist and album names', async ({
  mock,
}) => {
  mock.method(metalArchivesClient, 'searchAlbums', async () =>
    searchResponse(searchRows([{ id: '123' }, { id: '789' }]))
  );
  const pageRequest = mock.method(metalArchivesClient, 'getBandPageHtml', async () => '');

  assert.equal(await metalArchivesArtistGenres(song), undefined);
  assert.equal(pageRequest.mock.callCount(), 0);
});

test('returns the confirmed band with an empty genre list when its profile has no genre', async ({
  mock,
}) => {
  mock.method(metalArchivesClient, 'searchAlbums', async () =>
    searchResponse(searchRows([{ id: '123' }]))
  );
  mock.method(metalArchivesClient, 'getBandPageHtml', async () => '<div id="band_stats"></div>');

  assert.deepEqual(await metalArchivesArtistGenres(song), {
    bandName: 'Example Band',
    bandId: '123',
    bandUrl: 'https://www.metal-archives.com/bands/Example_Band/123',
    genres: [],
  });
});

test('returns no result for a non-exact artist match', async ({ mock }) => {
  mock.method(metalArchivesClient, 'searchAlbums', async () =>
    searchResponse([
      [
        '<a href="https://www.metal-archives.com/bands/Other_Band/123">Other Band</a>',
        '<a href="https://www.metal-archives.com/albums/Other_Band/Example_Album/456">Example Album</a>',
      ],
    ])
  );
  const pageRequest = mock.method(metalArchivesClient, 'getBandPageHtml', async () => '');

  assert.equal(await metalArchivesArtistGenres(song), undefined);
  assert.equal(pageRequest.mock.callCount(), 0);
});
