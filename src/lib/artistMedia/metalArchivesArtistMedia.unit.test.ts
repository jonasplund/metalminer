import assert from 'node:assert/strict';
import { test } from 'node:test';
import { metalArchivesClient } from '../clients/metalArchivesClient';
import { metalArchivesArtistMedia } from './metalArchivesArtistMedia';

const song = { artist: 'Example Band', album: 'Example Album', title: 'Example Song' };

test('gets the logo and photo from the exact Metal Archives artist and album match', async ({
  mock,
}) => {
  mock.method(metalArchivesClient, 'searchAlbums', async () => ({
    error: '',
    iTotalRecords: 1,
    iTotalDisplayRecords: 1,
    sEcho: 1,
    aaData: [
      [
        '<a href="https://www.metal-archives.com/bands/Example_Band/123">Example Band</a>',
        '<a href="https://www.metal-archives.com/albums/Example_Band/Example_Album/456">Example Album</a>',
      ],
    ],
  }));
  mock.method(globalThis, 'fetch', async () =>
    new Response(new Uint8Array([1, 2, 3]), { headers: { 'content-type': 'image/jpeg' } })
  );
  const pageRequest = mock.method(
    metalArchivesClient,
    'getBandPageHtml',
    async () =>
      '<div id="logo"><img src="/images/1/1_logo.jpg"></div>' +
      '<div id="photo"><img src="https://www.metal-archives.com/images/1/1_photo.jpg"></div>'
  );

  assert.deepEqual(await metalArchivesArtistMedia(song), {
    bandId: '123',
    bandUrl: 'https://www.metal-archives.com/bands/Example_Band/123',
    logo: {
      sourceUrl: 'https://www.metal-archives.com/images/1/1_logo.jpg',
      sourcePageUrl: 'https://www.metal-archives.com/bands/Example_Band/123',
      bytes: new Uint8Array([1, 2, 3]),
      contentType: 'image/jpeg',
    },
    photo: {
      sourceUrl: 'https://www.metal-archives.com/images/1/1_photo.jpg',
      sourcePageUrl: 'https://www.metal-archives.com/bands/Example_Band/123',
      bytes: new Uint8Array([1, 2, 3]),
      contentType: 'image/jpeg',
    },
  });
  assert.deepEqual(pageRequest.mock.calls[0].arguments, [
    'https://www.metal-archives.com/bands/Example_Band/123',
  ]);
});

test('does not open a band page without an exact artist and album match', async ({ mock }) => {
  mock.method(metalArchivesClient, 'searchAlbums', async () => ({
    error: '',
    iTotalRecords: 1,
    iTotalDisplayRecords: 1,
    sEcho: 1,
    aaData: [
      [
        '<a href="https://www.metal-archives.com/bands/Other_Band/123">Other Band</a>',
        '<a href="https://www.metal-archives.com/albums/Other_Band/Other_Album/456">Other Album</a>',
      ],
    ],
  }));
  const pageRequest = mock.method(metalArchivesClient, 'getBandPageHtml', async () => '');

  assert.equal(await metalArchivesArtistMedia(song), undefined);
  assert.equal(pageRequest.mock.callCount(), 0);
});
