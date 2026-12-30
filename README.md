# Metalminer

A node module to extract music related info from various sources.

## Install

Requires Node.js 22.22.2 or newer in the 22.x line, 24.15.0 or newer in the 24.x line, or Node.js 26 and later.

`npm install metalminer`

## Testing

- `npm test` runs unit tests with mocked upstream responses and needs no network access.
- `npm run test:integration` runs live band-info, lyrics, and similar-artist tests against public providers.

### Integration tests that require API keys

Set `METALMINER_LIVE_AUTH` to `1` and supply the relevant variables in the same terminal
session. The suite reads keys from environment variables and skips each provider whose key is missing.

| Provider   | Environment variable           | Requirements                                                                                                                                                                                                                                                                                                                                                                         |
| ---------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| YouTube    | `METALMINER_GOOGLE_API_KEY`    | Enable YouTube Data API v3 in the Google Cloud project that owns the key. If the key has API restrictions, allow YouTube Data API v3. If it has IP restrictions, allow the public outbound IP of the machine running the test. Website-restricted keys are for browser calls. [Google Cloud key restrictions](https://docs.cloud.google.com/api-keys/docs/add-restrictions-api-keys) |
| Last.fm    | `METALMINER_LASTFM_API_KEY`    | The account that owns the key needs Last.fm Pro for similar-artist lookups. [Last.fm API policy update](https://www.reddit.com/r/lastfm/comments/1y5yhq8/api_update_pro_will_not_be_required_to_use/)                                                                                                                                                                                |
| setlist.fm | `METALMINER_SETLISTFM_API_KEY` | Use an active key for an approved application. If the key shows **Inactive**, request reactivation. [setlist.fm API settings](https://www.setlist.fm/settings/api)                                                                                                                                                                                                                   |

For example, to run the public tests and the YouTube test in PowerShell:

```powershell
$env:METALMINER_LIVE_AUTH = '1'
$env:METALMINER_GOOGLE_API_KEY = Read-Host -MaskInput 'Google API key'
npm run test:integration
```

## Example usage

```typescript
import { metalminer } from 'metalminer';

const songInfo = {
  title: 'Song Title',
  artist: 'Band name',
  album: 'Album name',
};

const config = {
  remotesEnabled: {
    google: true,
    lastfm: true,
    metalArchives: true,
    musicBrainz: true,
    lrclib: true,
    setlistfm: true,
    songLyrics: true,
    wikipedia: true,
    youtube: true,
  },
  lastfm: {
    apiKey: 'Enter api key for lastfm',
  },
  setlistfm: {
    apiKey: 'Enter api key for setlistfm',
  },
  youtube: {
    googleApiKey: 'Enter api key for google',
  },
};

const lyrics = await metalminer(config).getLyrics(songInfo);
```

## Types

```typescript
interface SongInfo {
  title: string;
  artist: string;
  album: string;
  musicBrainzArtistId?: string;
}

interface ResultObject<T> {
  name: string;
  data: T | undefined;
}

interface ArtistMediaAsset {
  sourceUrl: string;
  sourcePageUrl: string;
  bytes: Uint8Array;
  contentType: 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif';
  author?: string;
  licenseName?: string;
  licenseUrl?: string;
}

interface ArtistMedia {
  logo?: ArtistMediaAsset;
  photo?: ArtistMediaAsset;
  bandId?: string;
  bandUrl?: string;
}

interface ArtistGenres {
  bandName: string;
  bandId: string;
  bandUrl: string;
  genres: string[];
}

interface MusicBrainzArtistGenreLookup {
  matchStatus: 'matched' | 'ambiguous' | 'no-match';
  requestedArtistName: string;
  candidates: Array<{
    artistId: string;
    artistName: string;
    artistUrl: string;
    score?: number;
    matchEvidence: 'confirmed-artist-id' | 'exact-artist-name';
    requestedNameMatches: boolean;
    genres?: string[];
  }>;
}

interface MusicBrainzReleaseGroupGenreLookup {
  matchStatus: 'matched' | 'ambiguous' | 'no-match' | 'missing-artist-id';
  artistId?: string;
  requestedAlbumTitle: string;
  candidates: Array<{
    releaseGroupId: string;
    title: string;
    releaseGroupUrl: string;
    score?: number;
    artistCreditIds: string[];
    artistCreditNames: string[];
    artistIdMatches: boolean;
    exactTitleMatches: boolean;
    genres?: string[];
  }>;
}
```

## Methods

Call these methods on the instance returned by `metalminer(config)`. Each takes a
`SongInfo` object and returns a promise of an array of provider results. Disabled
providers and providers whose requests fail are omitted. A provider can return an
entry with `data: undefined` when it finds no match.

Each HTTP request has a 10-second deadline, including the response body. To report
failures, pass an optional `onProviderError({ provider, message })` callback to
`metalminer(config)`. The callback receives a message without request queries,
credentials, or raw response bodies. Successful results are returned even when
another provider fails, and any promise returned by the callback is not awaited.

Wikipedia retries a throttled request once if it can honor the server's retry time
within six seconds. For longer retry times, Wikipedia requests fail promptly until
the cooldown expires.

| Method                                       | Return type                                                   | Providers                          | Result data                                                                                          |
| -------------------------------------------- | ------------------------------------------------------------- | ---------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `getLyrics(songInfo)`                        | `Promise<ResultObject<string>[]>`                             | Metal Archives, SongLyrics, LRCLIB | Sanitized lyrics HTML                                                                                |
| `getBandInfo(songInfo)`                      | `Promise<ResultObject<string>[]>`                             | Wikipedia, Metal Archives          | Sanitized biography HTML                                                                             |
| `getSimilarArtists(songInfo)`                | `Promise<ResultObject<string[]>[]>`                           | Metal Archives, Last.fm            | Artist names                                                                                         |
| `getVideo(songInfo)`                         | `Promise<ResultObject<string>[]>`                             | YouTube                            | YouTube video ID                                                                                     |
| `getSetlist(songInfo)`                       | `Promise<ResultObject<string[]>[]>`                           | setlist.fm                         | Song titles from the most recent show with a populated setlist in the provider response              |
| `getArtistMedia(songInfo)`                   | `Promise<ResultObject<ArtistMedia>[]>`                        | Metal Archives, Wikimedia Commons  | Band logo/photo bytes, source pages, and available license attribution                               |
| `getArtistGenres(songInfo)`                  | `Promise<ResultObject<ArtistGenres>[]>`                       | Metal Archives                     | Confirmed band name, band ID, band URL, and genre labels from the band profile                       |
| `getMusicBrainzArtistGenres(songInfo)`       | `Promise<ResultObject<MusicBrainzArtistGenreLookup>[]>`       | MusicBrainz                        | Artist MBID, exact-name match evidence, and genres                                                   |
| `getMusicBrainzReleaseGroupGenres(songInfo)` | `Promise<ResultObject<MusicBrainzReleaseGroupGenreLookup>[]>` | MusicBrainz                        | Release-group candidates, IDs, title and artist-credit evidence, and genres for a unique exact match |

For setlist.fm, supply `songInfo.musicBrainzArtistId` to look up that artist directly.
When looking up by name, MetalMiner returns no setlist if multiple distinct artists
have the same name. The complete setlist.fm lookup, including artist pagination,
has a 10-second deadline.

Artist media lookup uses an exact Metal Archives artist-and-album match for band logos and photos. When a confirmed `songInfo.musicBrainzArtistId` maps to one Wikidata item, Wikimedia Commons can supply a fallback photo with its available author/license metadata. The image bytes are included so the caller can validate and cache them locally. Metal Archives requests are spaced at least three seconds apart.

Artist genre lookup uses the same exact Metal Archives artist-and-album matching and returns the confirmed band identity alongside its profile genres. It does not depend on band artwork being present; a confirmed match can return an empty `genres` array when the profile has no genre value.

MusicBrainz requests use the supplied artist MBID when available. Name-based artist lookup accepts only one exact normalized name and returns ambiguity evidence otherwise. Release-group lookup requires an artist MBID, returns candidate IDs, scores, titles, and artist credits, and fetches genres only when exactly one candidate has both the requested artist and exact normalized album title. MusicBrainz requests use an identifiable User-Agent and are paced to at least 1.1 seconds apart.

LRCLIB follows `remotesEnabled.songLyrics` by default; set `remotesEnabled.lrclib`
to override it. Supply `songInfo.duration` in seconds when available to improve
exact-match accuracy. LRCLIB requires an identifiable User-Agent and applies
rate limits. Its content may be copyrighted; availability through its API is not a
reuse license, so callers remain responsible for their use of lyrics. See the
[LRCLIB API docs](https://lrclib.net/docs) and [terms](https://lrclib.net/terms).

### YouTube setup

Enable [YouTube Data API v3](https://developers.google.com/youtube/v3/getting-started) in your
Google Cloud project and set `youtube.googleApiKey` in the configuration passed to `metalminer()`.
The Google and YouTube provider flags must both be enabled. When upgrading to 3.0.0, remove
`youtube.customYoutubeSearchEngine` from your configuration.
