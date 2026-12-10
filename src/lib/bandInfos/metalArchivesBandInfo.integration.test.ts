import assert from 'node:assert/strict';
import { test } from 'node:test';
import { metalArchivesBandInfo } from './metalArchivesBandInfo';

test('gets live Metal Archives band info', { timeout: 5000 }, async () => {
  const bandInfo = await metalArchivesBandInfo({
    artist: 'Pain of Salvation',
    album: 'Entropia',
    title: '01 - ! (Foreword)',
  });

  assert.ok(bandInfo);
});
