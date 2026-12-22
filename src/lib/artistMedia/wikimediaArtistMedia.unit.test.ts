import assert from 'node:assert/strict';
import { test } from 'node:test';
import { wikimediaArtistMedia } from './wikimediaArtistMedia';

const musicBrainzArtistId = '12345678-1234-1234-1234-123456789abc';

test('gets an attributed bounded Commons photo from a confirmed MusicBrainz artist ID', async ({
  mock,
}) => {
  const calls = mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
    const url = new URL(input.toString());
    if (url.hostname === 'upload.wikimedia.org') {
      return new Response(new Uint8Array([1, 2, 3]), {
        headers: { 'content-type': 'image/jpeg' },
      });
    }
    if (url.hostname === 'query.wikidata.org') {
      assert.match(url.searchParams.get('query') ?? '', new RegExp(`P434 \\"${musicBrainzArtistId}\\"`));
      return Response.json({
        results: {
          bindings: [
            {
              item: { value: 'http://www.wikidata.org/entity/Q123' },
              image: {
                value: 'http://commons.wikimedia.org/wiki/Special:FilePath/Example%20Band.jpg',
              },
            },
          ],
        },
      });
    }
    assert.equal(url.searchParams.get('titles'), 'File:Example Band.jpg');
    assert.equal(url.searchParams.get('iiurlwidth'), '640');
    return Response.json({
      query: {
        pages: [
          {
            imageinfo: [
              {
                thumburl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/example.jpg',
                descriptionurl: 'https://commons.wikimedia.org/wiki/File:Example_Band.jpg',
                extmetadata: {
                  Artist: { value: '<a href="https://author.test">Example Author</a>' },
                  LicenseShortName: { value: 'CC BY-SA 4.0' },
                  LicenseUrl: { value: 'https://creativecommons.org/licenses/by-sa/4.0/' },
                },
              },
            ],
          },
        ],
      },
    });
  });

  assert.deepEqual(
    await wikimediaArtistMedia({
      artist: 'Example Band',
      album: 'Example Album',
      title: 'Example Song',
      musicBrainzArtistId,
    }),
    {
      photo: {
        sourceUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/example.jpg',
        sourcePageUrl: 'https://commons.wikimedia.org/wiki/File:Example_Band.jpg',
        bytes: new Uint8Array([1, 2, 3]),
        contentType: 'image/jpeg',
        author: 'Example Author',
        licenseName: 'CC BY-SA 4.0',
        licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
      },
    }
  );
  assert.equal(calls.mock.callCount(), 3);
});

test('requires a valid MusicBrainz ID and rejects ambiguous Wikidata matches', async ({ mock }) => {
  const calls = mock.method(globalThis, 'fetch', async () =>
    Response.json({
      results: {
        bindings: [
          {
            item: { value: 'http://www.wikidata.org/entity/Q123' },
            image: {
              value: 'http://commons.wikimedia.org/wiki/Special:FilePath/Example%20Band.jpg',
            },
          },
          {
            item: { value: 'http://www.wikidata.org/entity/Q456' },
            image: {
              value: 'http://commons.wikimedia.org/wiki/Special:FilePath/Example%20Band.jpg',
            },
          },
        ],
      },
    })
  );

  assert.equal(
    await wikimediaArtistMedia({ artist: 'Example Band', album: 'Example Album', title: 'Song' }),
    undefined
  );
  assert.equal(
    await wikimediaArtistMedia({
      artist: 'Example Band',
      album: 'Example Album',
      title: 'Song',
      musicBrainzArtistId,
    }),
    undefined
  );
  assert.equal(calls.mock.callCount(), 1);
});
