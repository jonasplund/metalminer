import assert from 'node:assert/strict';
import { test } from 'node:test';
import { musicBrainzClient } from './musicBrainzClient';

const artistId = '12345678-1234-1234-1234-123456789abc';
const releaseGroupId = '87654321-4321-4321-4321-cba987654321';

test('MusicBrainz requests identify MetalMiner, use JSON, and keep the request interval', async ({
  mock,
}) => {
  const starts: number[] = [];
  const requests = mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
    starts.push(Date.now());
    return Response.json({ id: releaseGroupId, title: 'AC/DC Renewal', genres: [] });
  });

  await Promise.all([
    musicBrainzClient.searchReleaseGroups(artistId, 'AC/DC Renewal'),
    musicBrainzClient.lookupReleaseGroup(releaseGroupId),
  ]);

  assert.equal(requests.mock.callCount(), 2);
  const [searchUrl, lookupUrl] = requests.mock.calls.map(
    (call) => new URL(String(call.arguments[0]))
  );
  assert.equal(searchUrl.pathname, '/ws/2/release-group');
  assert.equal(
    searchUrl.searchParams.get('query'),
    `arid:${artistId} AND releasegroup:"AC\\/DC Renewal"`
  );
  assert.equal(searchUrl.searchParams.get('fmt'), 'json');
  assert.equal(lookupUrl.pathname, `/ws/2/release-group/${releaseGroupId}`);
  assert.equal(lookupUrl.searchParams.get('inc'), 'genres');
  assert.ok(starts[1] - starts[0] >= 1000);
  for (const call of requests.mock.calls) {
    const init = call.arguments[1];
    const headers = new Headers(init?.headers);
    assert.match(headers.get('user-agent') ?? '', /^MetalMiner\/\d+\.\d+\.\d+/);
    assert.equal(headers.get('accept'), 'application/json');
  }
});
