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
