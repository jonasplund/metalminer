import assert from 'node:assert/strict';
import { test } from 'node:test';
import { googleClient } from './googleClient';
import { lastfmClient } from './lastfmClient';
import { metalArchivesClient } from './metalArchivesClient';
import { setlistfmClient } from './setlistfmClient';
import { songLyricsClient } from './songLyricsClient';

test('search clients preserve reserved characters inside query values', async ({ mock }) => {
  const fetchSearch = mock.method(globalThis, 'fetch', async (): Promise<Response> =>
    Response.json({})
  );
  const artist = 'A & B + Ç #1?';
  const album = 'Volume 1 + 2 & 3';
  const title = 'Track #1 + 2?';
  const apiKey = 'fixture+key&value';

  await metalArchivesClient.searchSongs(`01 - ${title}`, artist, album);
  await metalArchivesClient.searchAlbums(`${album}(Deluxe)`, artist);
  await metalArchivesClient.getSimilarArtists(artist, `${album}(Deluxe)`);
  await lastfmClient.getSimilarArtists(artist, apiKey);
  await setlistfmClient.searchArtists(artist, apiKey);
  await googleClient.searchBandWikipediaHtml(artist);

  const urls = fetchSearch.mock.calls.map((call) => new URL(String(call.arguments[0])));
  assert.deepEqual(urls.map((url) => url.hash), ['', '', '', '', '', '']);
  assert.deepEqual(urls.map((url) => Object.fromEntries(url.searchParams)), [
    { songTitle: title, bandName: artist, releaseTitle: album },
    { bandName: artist, releaseTitle: album },
    { bandName: artist, releaseTitle: album },
    { method: 'artist.getsimilar', artist: artist.toLowerCase(), api_key: apiKey, format: 'json' },
    { artistName: artist },
    { q: `${artist} band site:en.wikipedia.org` },
  ]);
});

test('SongLyrics uses HTTPS and keeps the artist and track in separate path segments', async ({ mock }) => {
  const fetchLyrics = mock.method(globalThis, 'fetch', async (): Promise<Response> =>
    new Response('Lyrics')
  );
  await songLyricsClient.getLyricsHtml('A/C & B', '01 - Track #1 / 2?');

  const url = new URL(String(fetchLyrics.mock.calls[0].arguments[0]));
  assert.equal(url.origin, 'https://www.songlyrics.com');
  assert.equal(url.search, '');
  assert.equal(url.hash, '');
  assert.deepEqual(url.pathname.slice(1).split('/').map(decodeURIComponent), [
    'a/c-&-b',
    'track-#1-/-2?-lyrics',
  ]);
});

test('SongLyrics retries 404s with normalized catalog slugs and preserves other errors', async ({ mock }) => {
  const fetchLyrics = mock.method(globalThis, 'fetch', async (): Promise<Response> =>
    new Response('Lyrics')
  );
  fetchLyrics.mock.mockImplementationOnce(async () => new Response(null, { status: 404 }));

  assert.equal(await songLyricsClient.getLyricsHtml('AC/DC', 'Thunderstruck'), 'Lyrics');
  assert.deepEqual(fetchLyrics.mock.calls.map((call) => new URL(String(call.arguments[0])).pathname), [
    '/ac%2Fdc/thunderstruck-lyrics',
    '/acdc/thunderstruck-lyrics',
  ]);

  fetchLyrics.mock.mockImplementationOnce(async () => new Response(null, { status: 503 }));
  await assert.rejects(songLyricsClient.getLyricsHtml('AC/DC', 'Thunderstruck'), { status: 503 });
  assert.equal(fetchLyrics.mock.callCount(), 3);

  for (const [artist, title, pathname] of [
    ["Guns N' Roses", "Sweet Child O' Mine", '/guns-n-roses/sweet-child-o-mine-lyrics'],
    ['Mötley Crüe', 'Kickstart My Heart', '/motley-crue/kickstart-my-heart-lyrics'],
  ]) {
    fetchLyrics.mock.mockImplementationOnce(async () => new Response(null, { status: 404 }));
    assert.equal(await songLyricsClient.getLyricsHtml(artist, title), 'Lyrics');
    const calls = fetchLyrics.mock.calls;
    const lastCall = calls[calls.length - 1];
    assert.equal(new URL(String(lastCall?.arguments[0])).pathname, pathname);
  }
  assert.equal(fetchLyrics.mock.callCount(), 7);
});
