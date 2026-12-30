import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SongInfo } from '../../types/SongInfo';
import { lrclibClient } from './lrclibClient';

const song: SongInfo = {
  artist: 'Metallica',
  album: 'Metallica',
  title: '01 - Enter Sandman',
  duration: 331.4,
};

test('LRCLIB lookup sends exact song metadata and identifies MetalMiner', async ({ mock }) => {
  const fetchLyrics = mock.method(globalThis, 'fetch', async (): Promise<Response> =>
    Response.json({ plainLyrics: 'Lyrics' })
  );

  assert.deepEqual(await lrclibClient.getLyrics(song), { plainLyrics: 'Lyrics' });
  const [url, options] = fetchLyrics.mock.calls[0].arguments;
  const requestUrl = new URL(String(url));
  assert.equal(requestUrl.origin + requestUrl.pathname, 'https://lrclib.net/api/get');
  assert.equal(requestUrl.searchParams.get('artist_name'), song.artist);
  assert.equal(requestUrl.searchParams.get('album_name'), song.album);
  assert.equal(requestUrl.searchParams.get('track_name'), 'Enter Sandman');
  assert.equal(requestUrl.searchParams.get('duration'), '331');
  assert.match(new Headers(options?.headers).get('user-agent') ?? '', /^MetalMiner\/\d+\.\d+\.\d+/);
});

test('LRCLIB omits an unusable duration and an empty album', async ({ mock }) => {
  const fetchLyrics = mock.method(globalThis, 'fetch', async (): Promise<Response> =>
    Response.json({})
  );

  await lrclibClient.getLyrics({ artist: song.artist, album: '', title: song.title, duration: 0 });
  const requestUrl = new URL(String(fetchLyrics.mock.calls[0].arguments[0]));
  assert.equal(requestUrl.searchParams.has('album_name'), false);
  assert.equal(requestUrl.searchParams.has('duration'), false);
});
