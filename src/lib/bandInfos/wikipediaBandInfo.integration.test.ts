import assert from 'node:assert/strict';
import { test } from 'node:test';
import { wikipediaBandInfo } from './wikipediaBandInfo';

test('gets live Wikipedia band info', { timeout: 5000 }, async () => {
  const bandInfo = await wikipediaBandInfo({
    artist: 'Pain of Salvation',
    album: 'Entropia',
    title: '01 - ! (Foreword)',
  });

  assert.ok(bandInfo);
});
