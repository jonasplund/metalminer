import assert from 'node:assert/strict';
import { test } from 'node:test';
import { wikipediaBandInfo } from './wikipediaBandInfo';

test('gets live Wikipedia band info for a remastered album label', { timeout: 5000 }, async () => {
  const bandInfo = await wikipediaBandInfo({
    artist: 'Pain of Salvation',
    album: 'Entropia (Remastered)',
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

test('uses the release to distinguish bands with the same Wikipedia name', { timeout: 15000 }, async () => {
  const [japanese, swedish] = await Promise.all([
    wikipediaBandInfo({ artist: 'Ghost', album: 'Hypnotic Underworld', title: 'Hazy Paradise' }),
    wikipediaBandInfo({ artist: 'Ghost', album: 'Opus Eponymous', title: 'Ritual' }),
  ]);

  assert.ok(japanese?.includes('Masaki Batoh'));
  assert.ok(swedish?.includes('Tobias Forge'));
});
