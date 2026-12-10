import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SongInfo } from '../types/SongInfo';
import { lastfmClient } from './clients/lastfmClient';
import { metalArchivesClient } from './clients/metalArchivesClient';
import { setlistfmClient } from './clients/setlistfmClient';
import { songLyricsClient } from './clients/songLyricsClient';
import { youtubeClient } from './clients/youtubeClient';
import { metalArchivesLyrics } from './lyrics/metalArchivesLyrics';
import { songLyricsLyrics } from './lyrics/songLyricsLyrics';
import { setlistfmSetlist } from './setlists/setlistfmSetlist';
import { lastfmSimilarArtists } from './similarArtists/lastfmSimilarArtists';
import { metalArchivesSimilarArtists } from './similarArtists/metalArchivesSimilarArtists';
import { youtubeVideo } from './videos/youtubeVideo';

const song: SongInfo = { artist: 'Metallica', album: 'Metallica', title: 'Enter Sandman' };

test('Metal Archives lyrics fetches the track ID and handles unavailable lyrics', async ({ mock }) => {
  mock.method(metalArchivesClient, 'searchSongs', async () => ({
    error: '',
    iTotalDisplayRecords: 1,
    aaData: [['', '', '', '', '<a id="lyricsLink_42">Lyrics</a>']],
  }));
  const getLyrics = mock.method(metalArchivesClient, 'getLyrics', async () => 'lyrics not available');

  assert.equal(await metalArchivesLyrics(song), undefined);
  assert.deepEqual(getLyrics.mock.calls.map((call) => call.arguments), [['42']]);
});

test('SongLyrics ignores its no-lyrics placeholder', async ({ mock }) => {
  mock.method(songLyricsClient, 'getLyricsHtml', async () =>
    '<div id="songLyricsDiv">Sorry, we have no lyrics for this song.</div>'
  );

  assert.equal(await songLyricsLyrics(song), undefined);
});

test('Metal Archives recommendations use the band ID and decode names', async ({ mock }) => {
  mock.method(metalArchivesClient, 'searchAlbums', async () => ({
    error: '',
    iTotalDisplayRecords: 1,
    aaData: [['<a href="https://www.metal-archives.com/bands/Metallica/125" >Metallica</a>']],
  }));
  const getRecommendations = mock.method(metalArchivesClient, 'getRecommendations', async () =>
    '<a href="/bands/Some_B%C3%A4nd/42">Some Bänd</a>'
  );

  assert.deepEqual(await metalArchivesSimilarArtists(song), ['Some Bänd']);
  assert.deepEqual(getRecommendations.mock.calls.map((call) => call.arguments), [['125']]);
});

test('Last.fm filters weak matches and unnamed artists', async ({ mock }) => {
  mock.method(lastfmClient, 'getSimilarArtists', async () => ({
    similarartists: {
      artist: [
        { name: 'Named match', match: '0.75' },
        { name: 'Weak match', match: '0.5' },
        { name: '', match: '0.9' },
      ],
    },
  }));

  assert.deepEqual(await lastfmSimilarArtists(song), ['Named match']);
});

test('YouTube extracts the video ID and handles empty search results', async ({ mock }) => {
  const getVideo = mock.method(
    youtubeClient,
    'getVideo',
    async (): Promise<{ items: { link: string }[] }> => ({ items: [] })
  );
  getVideo.mock.mockImplementationOnce(async () => ({
    items: [{ link: 'https://www.youtube.com/watch?v=abcdefghijk' }],
  }));

  assert.equal(await youtubeVideo(song), 'abcdefghijk');
  assert.equal(await youtubeVideo(song), undefined);
});

test('setlist.fm selects the matching artist and skips a show with no setlist', async ({ mock }) => {
  mock.method(setlistfmClient, 'searchArtists', async () => ({
    artist: [
      { name: 'Different artist', mbid: 'different-id' },
      { name: 'METALLICA', mbid: 'metallica-id' },
    ],
  }));
  const searchSetlist = mock.method(setlistfmClient, 'searchSetlist', async () => ({
    setlist: [{ sets: { set: [] } }, { sets: { set: [{ song: [{ name: 'Enter Sandman' }] }] } }],
  }));

  assert.deepEqual(await setlistfmSetlist(song), ['Enter Sandman']);
  assert.deepEqual(searchSetlist.mock.calls.map((call) => call.arguments), [['metallica-id']]);
});
