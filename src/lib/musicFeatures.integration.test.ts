import assert from 'node:assert/strict';
import { test } from 'node:test';
import { metalminer } from '../index';
import { ConfigObject } from '../types/ConfigObject';
import { SongInfo } from '../types/SongInfo';

const song: SongInfo = { artist: 'Metallica', album: 'Metallica', title: 'Enter Sandman' };
const disabledRemotes: ConfigObject['remotesEnabled'] = {
  google: false,
  lastfm: false,
  metalArchives: false,
  setlistfm: false,
  songLyrics: false,
  wikipedia: false,
  youtube: false,
};
const liveOptions = { timeout: 10000 };

test('gets live lyrics from Metal Archives', liveOptions, async () => {
  const miner = metalminer({ remotesEnabled: { ...disabledRemotes, metalArchives: true } });
  const [result] = await miner.getLyrics(song);

  assert.ok(result?.data && result.data.length > 100 && /<br\b/i.test(result.data));
});

test('gets live lyrics from SongLyrics', liveOptions, async () => {
  const miner = metalminer({ remotesEnabled: { ...disabledRemotes, songLyrics: true } });
  const [result] = await miner.getLyrics(song);

  assert.ok(result?.data && result.data.length > 100 && /<br\b/i.test(result.data));
});

test('gets live similar artists from Metal Archives', liveOptions, async () => {
  const miner = metalminer({ remotesEnabled: { ...disabledRemotes, metalArchives: true } });
  const [result] = await miner.getSimilarArtists(song);

  assert.ok(Array.isArray(result?.data) && result.data.some((artist: unknown) =>
    typeof artist === 'string' && artist.trim()
  ));
});

const useCredentialedTests = process.env.METALMINER_LIVE_AUTH === '1';
const lastfmKey = useCredentialedTests ? process.env.METALMINER_LASTFM_API_KEY : undefined;
const setlistfmKey = useCredentialedTests ? process.env.METALMINER_SETLISTFM_API_KEY : undefined;
const googleKey = useCredentialedTests ? process.env.METALMINER_GOOGLE_API_KEY : undefined;
const searchEngine = useCredentialedTests ? process.env.METALMINER_YOUTUBE_SEARCH_ENGINE_ID : undefined;

test('gets live similar artists from Last.fm', liveOptions, async (context) => {
  if (!lastfmKey) {
    return context.skip('Set METALMINER_LIVE_AUTH=1 and METALMINER_LASTFM_API_KEY');
  }
  const miner = metalminer({
    remotesEnabled: { ...disabledRemotes, lastfm: true },
    lastfm: { apiKey: lastfmKey },
  });
  const [result] = await miner.getSimilarArtists(song);

  assert.ok(Array.isArray(result?.data) && result.data.some((artist: unknown) =>
    typeof artist === 'string' && artist.trim()
  ));
});

test('gets a live YouTube video ID', liveOptions, async (context) => {
  if (!googleKey || !searchEngine) {
    return context.skip('Set METALMINER_LIVE_AUTH=1 and the Google API key and search engine ID');
  }
  const miner = metalminer({
    remotesEnabled: { ...disabledRemotes, google: true, youtube: true },
    youtube: { googleApiKey: googleKey, customYoutubeSearchEngine: searchEngine },
  });
  const [result] = await miner.getVideo(song);

  assert.ok(result?.data && /^[\w-]{11}$/.test(result.data));
});

test('gets a live setlist from setlist.fm', liveOptions, async (context) => {
  if (!setlistfmKey) {
    return context.skip('Set METALMINER_LIVE_AUTH=1 and METALMINER_SETLISTFM_API_KEY');
  }
  const miner = metalminer({
    remotesEnabled: { ...disabledRemotes, setlistfm: true },
    setlistfm: { apiKey: setlistfmKey },
  });
  const [result] = await miner.getSetlist(song);

  assert.ok(result?.data?.some((title) => title.trim()));
});
