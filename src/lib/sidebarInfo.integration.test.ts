import assert from 'node:assert/strict';
import { test } from 'node:test';
import { metalminer } from '../index';
import type { ProviderFailure } from '../types/ConfigObject';
import type { SongInfo } from '../types/SongInfo';

const songInfo: SongInfo = {
  artist: 'Temperance',
  album: "Hermitage - Daruma's Eyes Pt. 2",
  title: '03 - A Hero Reborn',
};

test(
  'loads live Metal Archives sidebar data for Temperance - A Hero Reborn concurrently',
  { timeout: 30000 },
  async () => {
    const providerFailures: ProviderFailure[] = [];
    const miner = metalminer({
      remotesEnabled: {
        google: false,
        lastfm: false,
        metalArchives: true,
        setlistfm: false,
        songLyrics: false,
        wikipedia: false,
        youtube: false,
      },
      onProviderError: (failure) => {
        providerFailures.push(failure);
      },
    });

    const [lyrics, bandInfo, similarArtists] = await Promise.all([
      miner.getLyrics(songInfo),
      miner.getBandInfo(songInfo),
      miner.getSimilarArtists(songInfo),
    ]);

    assert.deepEqual(providerFailures, []);
    assert.ok(
      lyrics.find((result) => result.name === 'Metal Archives')?.data,
      'Metal Archives returned no lyrics'
    );
    assert.ok(
      bandInfo.find((result) => result.name === 'Metal Archives')?.data,
      'Metal Archives returned no band info'
    );
    assert.ok(
      similarArtists
        .find((result) => result.name === 'Metal Archives')
        ?.data?.some((artist) => artist.trim()),
      'Metal Archives returned no similar artists'
    );
  }
);
