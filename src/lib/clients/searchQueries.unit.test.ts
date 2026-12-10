import assert from 'node:assert/strict';
import { test } from 'node:test';
import { googleClient } from './googleClient';
import { lastfmClient } from './lastfmClient';
import { metalArchivesClient } from './metalArchivesClient';
import { setlistfmClient } from './setlistfmClient';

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
