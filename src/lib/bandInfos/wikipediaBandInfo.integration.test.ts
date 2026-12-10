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

test('gets the band biographies for ambiguous Wikipedia titles', { timeout: 15000 }, async () => {
  const [tool, yes] = await Promise.all([
    wikipediaBandInfo({ artist: 'Tool', album: 'Ænima', title: 'Stinkfist' }),
    wikipediaBandInfo({ artist: 'Yes', album: 'Fragile', title: 'Roundabout' }),
  ]);

  assert.ok(tool?.includes('Danny Carey'));
  assert.ok(yes?.includes('Jon Anderson'));
});
