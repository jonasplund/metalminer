import assert from 'node:assert/strict';
import { test } from 'node:test';
import { metalminer, ProviderFailure } from '../index';
import { SongInfo } from '../types/SongInfo';
import { lrclibClient } from './clients/lrclibClient';
import { lastfmClient } from './clients/lastfmClient';
import { metalArchivesClient } from './clients/metalArchivesClient';
import { setlistfmClient } from './clients/setlistfmClient';
import { songLyricsClient } from './clients/songLyricsClient';
import { youtubeClient } from './clients/youtubeClient';
import { ProviderRequestError } from './fetcher/providerRequestError';
import { metalArchivesLyrics } from './lyrics/metalArchivesLyrics';
import { songLyricsLyrics } from './lyrics/songLyricsLyrics';
import { runProviders } from './runProviders';
import { setlistfmSetlist } from './setlists/setlistfmSetlist';
import { lastfmSimilarArtists } from './similarArtists/lastfmSimilarArtists';
import { metalArchivesSimilarArtists } from './similarArtists/metalArchivesSimilarArtists';
import { youtubeVideo } from './videos/youtubeVideo';

const song: SongInfo = { artist: 'Metallica', album: 'Metallica', title: 'Enter Sandman' };

test('reports provider failures without discarding results from other providers', async ({
  mock,
}) => {
  const failures: ProviderFailure[] = [];
  mock.method(globalThis, 'fetch', async (url: string): Promise<Response> =>
    new URL(url).hostname === 'www.metal-archives.com'
      ? new Response('body with fixture-key', { status: 503 })
      : new Response('<div id="songLyricsDiv"><p>First line<br>Second line</p></div>')
  );
  const miner = metalminer({
    remotesEnabled: {
      google: false,
      lastfm: false,
      lrclib: false,
      metalArchives: true,
      setlistfm: false,
      songLyrics: true,
      wikipedia: false,
      youtube: false,
    },
    onProviderError: async (failure) => {
      failures.push(failure);
      throw new Error('test reporter failure');
    },
  });

  assert.deepEqual(await miner.getLyrics(song), [
    { name: 'Song Lyrics', data: '<p>First line<br>Second line</p>' },
  ]);
  assert.deepEqual(failures, [
    { provider: 'Metal Archives', message: 'www.metal-archives.com returned HTTP 503' },
  ]);
});

test('reports Metal Archives search errors even when the response status is 200', async ({
  mock,
}) => {
  mock.method(globalThis, 'fetch', async (): Promise<Response> =>
    Response.json({ error: 'untrusted upstream message', aaData: [] })
  );
  const failures: ProviderFailure[] = [];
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
      failures.push(failure);
    },
  });

  assert.deepEqual(await miner.getLyrics(song), []);
  assert.deepEqual(await miner.getBandInfo(song), []);
  assert.deepEqual(await miner.getSimilarArtists(song), []);
  assert.deepEqual(failures, [
    {
      provider: 'Metal Archives',
      message: 'Metal Archives returned an error for its songs search',
    },
    {
      provider: 'Metal Archives',
      message: 'Metal Archives returned an error for its albums search',
    },
    {
      provider: 'Metal Archives',
      message: 'Metal Archives returned an error for its albums search',
    },
  ]);
});

test('provider results with data come first, with priority preserved among populated results', async () => {
  const results = await runProviders<string[]>(
    [
      { name: 'empty', enabled: true, prio: 1, func: async () => [] },
      { name: 'lower priority', enabled: true, prio: 3, func: async () => ['Second artist'] },
      { name: 'higher priority', enabled: true, prio: 2, func: async () => ['First artist'] },
      { name: 'no match', enabled: true, prio: 0, func: async () => undefined },
    ],
    song
  );

  assert.deepEqual(
    results.map(({ name }) => name),
    ['higher priority', 'lower priority', 'no match', 'empty']
  );
});

test('Metal Archives lyrics fetches the track ID and handles unavailable lyrics', async ({
  mock,
}) => {
  mock.method(metalArchivesClient, 'searchSongs', async () => ({
    error: '',
    iTotalDisplayRecords: 1,
    aaData: [[song.artist, song.album, '', song.title, '<a id="lyricsLink_42">Lyrics</a>']],
  }));
  const getLyrics = mock.method(
    metalArchivesClient,
    'getLyrics',
    async () => 'lyrics not available'
  );

  assert.equal(await metalArchivesLyrics(song), undefined);
  assert.deepEqual(
    getLyrics.mock.calls.map((call) => call.arguments),
    [['42']]
  );
});

test('SongLyrics ignores its no-lyrics placeholder', async ({ mock }) => {
  mock.method(
    songLyricsClient,
    'getLyricsHtml',
    async () => '<div id="songLyricsDiv">Sorry, we have no lyrics for this song.</div>'
  );

  assert.equal(await songLyricsLyrics(song), undefined);
});

test('Metal Archives skips missing IDs, unrelated rows, and unavailable lyrics', async ({
  mock,
}) => {
  const row = [song.artist, song.album, 'Full-length', song.title];
  mock.method(metalArchivesClient, 'searchSongs', async () => ({
    iTotalDisplayRecords: 6,
    aaData: [
      [...row, 'No lyrics'],
      ['Other artist', ...row.slice(1), '<a id="lyricsLink_10">Lyrics</a>'],
      [row[0], 'Other album', ...row.slice(2), '<a id="lyricsLink_11">Lyrics</a>'],
      [...row, '<a id="lyricsLink_20">Lyrics</a>'],
      [...row, '<a id="lyricsLink_20">Lyrics</a>'],
      [...row, "<a id='lyricsLink_30'>Lyrics</a>"],
    ],
  }));
  const getLyrics = mock.method(metalArchivesClient, 'getLyrics', async (id: string) =>
    id === '30' ? 'First line<br>Second line' : 'Lyrics not available'
  );

  assert.equal(await metalArchivesLyrics(song), 'First line<br>Second line');
  assert.deepEqual(
    getLyrics.mock.calls.map((call) => call.arguments),
    [['20'], ['30']]
  );
});

test('Metal Archives makes no lyrics request when the matching row has no valid ID', async ({
  mock,
}) => {
  mock.method(metalArchivesClient, 'searchSongs', async () => ({
    iTotalDisplayRecords: 1,
    aaData: [[song.artist, song.album, 'Full-length', song.title, 'No lyrics']],
  }));
  const getLyrics = mock.method(metalArchivesClient, 'getLyrics', async () => 'Unexpected lyrics');

  assert.equal(await metalArchivesLyrics(song), undefined);
  assert.equal(getLyrics.mock.callCount(), 0);
});

test('Metal Archives tries another lyrics link after 404 or 410 and reports other failures', async ({
  mock,
}) => {
  mock.method(metalArchivesClient, 'searchSongs', async () => ({
    iTotalDisplayRecords: 3,
    aaData: ['10', '20', '30'].map((id) => [
      song.artist,
      song.album,
      'Full-length',
      song.title,
      `<a id="lyricsLink_${id}">Lyrics</a>`,
    ]),
  }));
  const getLyrics = mock.method(
    metalArchivesClient,
    'getLyrics',
    async (id: string): Promise<string> => {
      if (id === '10' || id === '20') {
        throw new ProviderRequestError('Lyrics link is gone', id === '10' ? 404 : 410);
      }
      return 'Available lyrics';
    }
  );

  assert.equal(await metalArchivesLyrics(song), 'Available lyrics');
  assert.deepEqual(
    getLyrics.mock.calls.map((call) => call.arguments),
    [['10'], ['20'], ['30']]
  );

  getLyrics.mock.mockImplementationOnce(async () => {
    throw new ProviderRequestError('Access denied', 403);
  });
  await assert.rejects(metalArchivesLyrics(song), { message: 'Access denied', status: 403 });
  assert.equal(getLyrics.mock.callCount(), 4);
});

test('both lyrics providers preserve line breaks and remove active markup', async ({ mock }) => {
  const fragment =
    '<p onclick="untrusted">First line<br>Second line</p><svg><title>untrusted</title></svg>';
  mock.method(metalArchivesClient, 'searchSongs', async () => ({
    error: '',
    iTotalDisplayRecords: 1,
    aaData: [[song.artist, song.album, '', song.title, '<a id="lyricsLink_42">Lyrics</a>']],
  }));
  mock.method(metalArchivesClient, 'getLyrics', async () => fragment);
  mock.method(
    songLyricsClient,
    'getLyricsHtml',
    async () => `<div id="songLyricsDiv">${fragment}</div>`
  );

  const expected = '<p>First line<br>Second line</p>';
  assert.equal(await metalArchivesLyrics(song), expected);
  assert.equal(await songLyricsLyrics(song), expected);
});

test('getLyrics follows the lyrics provider flag unless LRCLIB is explicitly overridden', async ({
  mock,
}) => {
  const lookup = mock.method(lrclibClient, 'getLyrics', async () => ({ plainLyrics: 'Lyrics' }));
  mock.method(
    songLyricsClient,
    'getLyricsHtml',
    async () => '<div id="songLyricsDiv">Sorry, we have no lyrics for this song.</div>'
  );
  const remotesEnabled = {
    google: false,
    lastfm: false,
    metalArchives: false,
    setlistfm: false,
    songLyrics: false,
    wikipedia: false,
    youtube: false,
  };
  const disabled = metalminer({ remotesEnabled });
  const enabled = metalminer({ remotesEnabled: { ...remotesEnabled, songLyrics: true } });
  const explicitlyDisabled = metalminer({
    remotesEnabled: { ...remotesEnabled, songLyrics: true, lrclib: false },
  });

  assert.deepEqual(await disabled.getLyrics(song), []);
  assert.deepEqual(await enabled.getLyrics(song), [
    { name: 'LRCLIB', data: 'Lyrics' },
    { name: 'Song Lyrics', data: undefined },
  ]);
  assert.deepEqual(await explicitlyDisabled.getLyrics(song), [
    { name: 'Song Lyrics', data: undefined },
  ]);
  assert.equal(lookup.mock.callCount(), 1);
});

test('Metal Archives recommendations return the displayed band names from valid links', async ({
  mock,
}) => {
  mock.method(metalArchivesClient, 'searchAlbums', async () => ({
    error: '',
    iTotalDisplayRecords: 1,
    aaData: [
      ["<a href='/bands/Metallica_Tribute/42'>Metallica Tribute</a>", 'Metallica'],
      ["<a href='/bands/Metallica/125'>Metallica</a>", 'Metallica'],
    ],
  }));
  const getRecommendations = mock.method(
    metalArchivesClient,
    'getRecommendations',
    async () =>
      '<a href="/bands/AC%2FDC/42">AC/DC</a>' +
      '<a href="/bands/Blue_Oyster_Cult/43">Blue Öyster Cult</a>' +
      '<a href="https://example.test/bands/Unrelated/44">Unrelated</a>' +
      '<a href="/bands/AC%2FDC/42">AC/DC</a>'
  );

  assert.deepEqual(
    await metalArchivesSimilarArtists({ ...song, album: 'Metallica (Remastered)' }),
    ['AC/DC', 'Blue Öyster Cult']
  );
  assert.deepEqual(
    getRecommendations.mock.calls.map((call) => call.arguments),
    [['125']]
  );
});

test('Metal Archives lyrics fall back to the base release and still match the exact track', async ({
  mock,
}) => {
  const search = mock.method(
    metalArchivesClient,
    'searchSongs',
    async (_title: string, _artist: string, release: string) => ({
      iTotalDisplayRecords: 2,
      aaData:
        release === song.album
          ? [
              [
                song.artist,
                song.album,
                'Full-length',
                'Another track',
                '<a id="lyricsLink_10">Lyrics</a>',
              ],
              [
                song.artist,
                song.album,
                'Full-length',
                song.title,
                '<a id="lyricsLink_20">Lyrics</a>',
              ],
            ]
          : [],
    })
  );
  const getLyrics = mock.method(metalArchivesClient, 'getLyrics', async () => 'Available lyrics');
  const edition = `${song.album} (Remastered)`;

  assert.equal(await metalArchivesLyrics({ ...song, album: edition }), 'Available lyrics');
  assert.deepEqual(
    search.mock.calls.map((call) => call.arguments[2]),
    [edition, song.album]
  );
  assert.deepEqual(
    getLyrics.mock.calls.map((call) => call.arguments),
    [['20']]
  );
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

  assert.deepEqual(await lastfmSimilarArtists(song, 'fixture-key'), ['Named match']);
});

test('MetalMiner instances keep their provider flags and credentials separate', async ({
  mock,
}) => {
  const search = mock.method(lastfmClient, 'getSimilarArtists', async () => ({
    similarartists: { artist: [{ name: 'Named match', match: '0.75' }] },
  }));
  const remotesEnabled = {
    google: false,
    lastfm: true,
    metalArchives: false,
    setlistfm: false,
    songLyrics: false,
    wikipedia: false,
    youtube: false,
  };
  const firstSettings = { remotesEnabled, lastfm: { apiKey: 'first-fixture-key' } };
  const first = metalminer(firstSettings);
  const second = metalminer({ remotesEnabled, lastfm: { apiKey: 'second-fixture-key' } });
  const disabled = metalminer({ remotesEnabled: { ...remotesEnabled, lastfm: false } });

  firstSettings.lastfm.apiKey = 'updated-fixture-key';
  remotesEnabled.lastfm = false;

  const results = await Promise.all([
    first.getSimilarArtists(song),
    second.getSimilarArtists(song),
    disabled.getSimilarArtists(song),
  ]);
  const expectedMatch = [{ name: 'lastfm', data: ['Named match'] }];
  assert.deepEqual(results, [expectedMatch, expectedMatch, []]);
  assert.deepEqual(
    search.mock.calls.map((call) => call.arguments),
    [
      [song.artist, 'first-fixture-key'],
      [song.artist, 'second-fixture-key'],
    ]
  );
});

test('YouTube searches for embeddable videos and handles empty results', async ({ mock }) => {
  const fetchSearch = mock.method(globalThis, 'fetch', async (): Promise<Response> =>
    Response.json({ items: [] })
  );
  fetchSearch.mock.mockImplementationOnce(async () =>
    Response.json({ items: [{ id: { videoId: 'abcdefghijk' } }] })
  );

  const settings = { googleApiKey: 'fixture-key' };
  const track = { ...song, artist: 'A & B', title: '01 - Track #1' };
  assert.equal(await youtubeVideo(track, settings), 'abcdefghijk');
  assert.equal(await youtubeVideo(track, settings), undefined);

  const url = new URL(String(fetchSearch.mock.calls[0].arguments[0]));
  assert.equal(url.origin + url.pathname, 'https://youtube.googleapis.com/youtube/v3/search');
  assert.equal(url.searchParams.get('q'), 'A & B Track #1 official');
  assert.equal(url.searchParams.get('key'), 'fixture-key');
  assert.equal(url.searchParams.get('type'), 'video');
  assert.equal(url.searchParams.get('videoEmbeddable'), 'true');
});

test('getVideo only calls the provider when Google and YouTube are enabled', async ({ mock }) => {
  const getVideo = mock.method(youtubeClient, 'getVideo', async () => ({
    items: [{ id: { videoId: 'abcdefghijk' } }],
  }));
  const settings = {
    remotesEnabled: {
      google: false,
      lastfm: false,
      metalArchives: false,
      setlistfm: false,
      songLyrics: false,
      wikipedia: false,
      youtube: false,
    },
  };

  const googleOnly = metalminer({
    ...settings,
    remotesEnabled: { ...settings.remotesEnabled, google: true },
  });
  assert.deepEqual(await googleOnly.getVideo(song), []);

  const youtubeOnly = metalminer({
    ...settings,
    remotesEnabled: { ...settings.remotesEnabled, youtube: true },
  });
  assert.deepEqual(await youtubeOnly.getVideo(song), []);
  assert.equal(getVideo.mock.callCount(), 0);

  const bothEnabled = metalminer({
    ...settings,
    remotesEnabled: { ...settings.remotesEnabled, google: true, youtube: true },
    youtube: { googleApiKey: 'fixture-key' },
  });
  assert.deepEqual(await bothEnabled.getVideo(song), [{ name: 'Youtube', data: 'abcdefghijk' }]);
  assert.equal(getVideo.mock.callCount(), 1);
});

test('getArtistMedia returns Commons artwork with its provider metadata', async ({ mock }) => {
  mock.method(globalThis, 'fetch', async (input: string | URL | Request): Promise<Response> => {
    const url = new URL(input.toString());
    if (url.hostname === 'query.wikidata.org') {
      return Response.json({
        results: {
          bindings: [
            {
              item: { value: 'http://www.wikidata.org/entity/Q123' },
              image: {
                value: 'http://commons.wikimedia.org/wiki/Special:FilePath/Example%20Band.jpg',
              },
            },
          ],
        },
      });
    }
    if (url.hostname === 'commons.wikimedia.org') {
      return Response.json({
        query: {
          pages: [
            {
              imageinfo: [
                {
                  thumburl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/example.jpg',
                  descriptionurl: 'https://commons.wikimedia.org/wiki/File:Example_Band.jpg',
                  extmetadata: { LicenseShortName: { value: 'CC BY-SA 4.0' } },
                },
              ],
            },
          ],
        },
      });
    }
    return new Response(new Uint8Array([1, 2, 3]), {
      headers: { 'content-type': 'image/jpeg' },
    });
  });
  const miner = metalminer({
    remotesEnabled: {
      google: false,
      lastfm: false,
      metalArchives: false,
      setlistfm: false,
      songLyrics: false,
      wikipedia: false,
      youtube: false,
    },
  });

  assert.deepEqual(
    await miner.getArtistMedia({
      ...song,
      musicBrainzArtistId: '12345678-1234-1234-1234-123456789abc',
    }),
    [
      {
        name: 'Wikimedia Commons',
        data: {
          photo: {
            sourceUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/example.jpg',
            sourcePageUrl: 'https://commons.wikimedia.org/wiki/File:Example_Band.jpg',
            bytes: new Uint8Array([1, 2, 3]),
            contentType: 'image/jpeg',
            licenseName: 'CC BY-SA 4.0',
          },
        },
      },
    ]
  );
});

test('setlist.fm skips empty shows and returns the songs from every set', async ({ mock }) => {
  const searchArtists = mock.method(setlistfmClient, 'searchArtists', async () => ({
    artist: [
      { name: 'Different artist', mbid: 'different-id' },
      { name: 'METALLICA', mbid: 'metallica-id' },
    ],
  }));
  const searchSetlist = mock.method(setlistfmClient, 'searchSetlist', async () => ({
    setlist: [
      { sets: { set: [{ song: [] }] } },
      { sets: { set: [{ song: [{ name: 'Enter Sandman' }] }, { song: [{ name: 'Encore' }] }] } },
    ],
  }));

  assert.deepEqual(await setlistfmSetlist(song, 'fixture-key'), ['Enter Sandman', 'Encore']);
  assert.deepEqual(
    searchSetlist.mock.calls.map((call) => call.arguments.slice(0, 2)),
    [['metallica-id', 'fixture-key']]
  );
  assert.equal(searchSetlist.mock.calls[0].arguments[2], searchArtists.mock.calls[0].arguments[3]);
});

test('setlist.fm checks later artist pages for another exact name match', async ({ mock }) => {
  const search = mock.method(
    setlistfmClient,
    'searchArtists',
    async (_name: string, _apiKey: string, page: number) => ({
      page,
      itemsPerPage: 1,
      total: 2,
      artist: [{ name: song.artist, mbid: page === 1 ? 'first-id' : 'second-id' }],
    })
  );
  const searchSetlist = mock.method(setlistfmClient, 'searchSetlist', async () => ({
    setlist: [],
  }));

  assert.equal(await setlistfmSetlist(song, 'fixture-key'), undefined);
  assert.deepEqual(
    search.mock.calls.map((call) => call.arguments[2]),
    [1, 2]
  );
  assert.equal(searchSetlist.mock.callCount(), 0);
});

test('setlist.fm uses an explicit MusicBrainz artist ID without searching by name', async ({
  mock,
}) => {
  const search = mock.method(setlistfmClient, 'searchArtists', async () => ({ artist: [] }));
  const searchSetlist = mock.method(setlistfmClient, 'searchSetlist', async () => ({
    setlist: [{ sets: { set: [{ song: [{ name: 'Enter Sandman' }] }] } }],
  }));
  const artistId = '12345678-1234-1234-1234-123456789abc';

  assert.deepEqual(
    await setlistfmSetlist({ ...song, musicBrainzArtistId: artistId }, 'fixture-key'),
    ['Enter Sandman']
  );
  assert.equal(search.mock.callCount(), 0);
  assert.deepEqual(
    searchSetlist.mock.calls.map((call) => call.arguments.slice(0, 2)),
    [[artistId, 'fixture-key']]
  );
});

test('setlist.fm uses one deadline for all artist pages and stops when it expires', async ({
  mock,
}) => {
  const controller = new AbortController();
  const timeout = mock.method(AbortSignal, 'timeout', () => controller.signal);
  const search = mock.method(
    setlistfmClient,
    'searchArtists',
    async (_name: string, _apiKey: string, page: number) => {
      if (page === 2) {
        controller.abort();
      }
      return {
        page,
        itemsPerPage: 1,
        total: 40,
        artist: [{ name: song.artist, mbid: 'selected-id' }],
      };
    }
  );
  const searchSetlist = mock.method(setlistfmClient, 'searchSetlist', async () => ({
    setlist: [],
  }));

  await assert.rejects(setlistfmSetlist(song, 'fixture-key'), {
    message: 'setlist.fm lookup timed out after 10 seconds',
  });
  assert.deepEqual(
    timeout.mock.calls.map((call) => call.arguments),
    [[10_000]]
  );
  assert.deepEqual(
    search.mock.calls.map((call) => call.arguments.slice(2)),
    [
      [1, controller.signal],
      [2, controller.signal],
    ]
  );
  assert.equal(searchSetlist.mock.callCount(), 0);
});
