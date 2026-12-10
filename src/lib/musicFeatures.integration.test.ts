import assert from 'node:assert/strict';
import { test } from 'node:test';
import { metalminer } from '../index';
import { ConfigObject } from '../types/ConfigObject';
import { SongInfo } from '../types/SongInfo';
import { setlistfmSetlist } from './setlists/setlistfmSetlist';
import { lastfmSimilarArtists } from './similarArtists/lastfmSimilarArtists';
import { youtubeVideo } from './videos/youtubeVideo';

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

  assert.ok(result?.data?.some((artist) => artist.trim()));
});

const useCredentialedTests = process.env.METALMINER_LIVE_AUTH === '1';
const lastfmKey = useCredentialedTests ? process.env.METALMINER_LASTFM_API_KEY : undefined;
const setlistfmKey = useCredentialedTests ? process.env.METALMINER_SETLISTFM_API_KEY : undefined;
const googleKey = useCredentialedTests ? process.env.METALMINER_GOOGLE_API_KEY : undefined;

test('gets live similar artists from Last.fm', liveOptions, async (context) => {
  if (!lastfmKey) {
    return context.skip('Set METALMINER_LIVE_AUTH=1 and METALMINER_LASTFM_API_KEY');
  }
  const artists = await lastfmSimilarArtists(song, lastfmKey);
  assert.ok(artists?.some((artist) => artist.trim()), 'Last.fm returned no qualifying similar artists');
});

test('gets a live YouTube video ID', liveOptions, async (context) => {
  if (!googleKey) {
    return context.skip('Set METALMINER_LIVE_AUTH=1 and METALMINER_GOOGLE_API_KEY for YouTube Data API v3');
  }
  const videoId = await youtubeVideo(song, { googleApiKey: googleKey });
  assert.ok(videoId, 'YouTube returned no embeddable video ID');
});

test('gets a live setlist from setlist.fm', liveOptions, async (context) => {
  if (!setlistfmKey) {
    return context.skip('Set METALMINER_LIVE_AUTH=1 and METALMINER_SETLISTFM_API_KEY');
  }
  const setlist = await setlistfmSetlist(song, setlistfmKey);
  assert.ok(setlist?.some((title) => title.trim()), 'setlist.fm returned no populated setlist');
});
