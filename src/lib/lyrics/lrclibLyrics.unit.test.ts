import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SongInfo } from '../../types/SongInfo';
import { lrclibClient } from '../clients/lrclibClient';
import { ProviderRequestError } from '../fetcher/providerRequestError';
import { lrclibLyrics } from './lrclibLyrics';

const song: SongInfo = { artist: 'Metallica', album: 'Metallica', title: 'Enter Sandman' };

test('LRCLIB lyrics preserve text line breaks and escape markup', async ({ mock }) => {
  mock.method(lrclibClient, 'getLyrics', async () => ({
    plainLyrics: '<script>unsafe</script>First line\r\n\r\nSecond line',
  }));

  assert.equal(
    await lrclibLyrics(song),
    '&lt;script&gt;unsafe&lt;/script&gt;First line<br><br>Second line'
  );
});

test('LRCLIB uses synced lyrics when plain lyrics are missing', async ({ mock }) => {
  mock.method(lrclibClient, 'getLyrics', async () => ({
    syncedLyrics: '[ar:Metallica]\n[00:01.20]First line\n[00:02.30]Second line',
  }));

  assert.equal(await lrclibLyrics(song), 'First line<br>Second line');
});

test('LRCLIB treats no match and instrumental records as empty results', async ({ mock }) => {
  const getLyrics = mock.method(lrclibClient, 'getLyrics', async () => {
    throw new ProviderRequestError('lrclib.net returned HTTP 404', 404);
  });

  assert.equal(await lrclibLyrics(song), undefined);
  getLyrics.mock.mockImplementationOnce(async () => ({ instrumental: true, plainLyrics: null }));
  assert.equal(await lrclibLyrics(song), undefined);
});

test('LRCLIB propagates upstream failures', async ({ mock }) => {
  mock.method(lrclibClient, 'getLyrics', async () => {
    throw new ProviderRequestError('lrclib.net returned HTTP 503', 503);
  });

  await assert.rejects(lrclibLyrics(song), {
    message: 'lrclib.net returned HTTP 503',
    status: 503,
  });
});
