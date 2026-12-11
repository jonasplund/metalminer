import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setlistfmClient } from './setlistfmClient';

test('setlist.fm follows relative redirects and retains the key within the original origin', async ({ mock }) => {
  const fetchPage = mock.method(globalThis, 'fetch', async (): Promise<Response> =>
    Response.json({ artist: [] })
  );
  fetchPage.mock.mockImplementationOnce(async () =>
    new Response(null, { status: 302, headers: { Location: '/rest/1.0/search/artists?p=2' } })
  );

  await setlistfmClient.searchArtists('Example', 'fixture-key', 2);

  assert.deepEqual(fetchPage.mock.calls.map((call) => String(call.arguments[0])), [
    'https://api.setlist.fm/rest/1.0/search/artists?artistName=Example&p=2',
    'https://api.setlist.fm/rest/1.0/search/artists?p=2',
  ]);
  for (const call of fetchPage.mock.calls) {
    assert.equal(call.arguments[1]?.redirect, 'manual');
    assert.equal(new Headers(call.arguments[1]?.headers).get('x-api-key'), 'fixture-key');
  }
});

test('setlist.fm blocks redirects to a different origin without making a second request', async ({ mock }) => {
  const fetchPage = mock.method(globalThis, 'fetch', async (): Promise<Response> =>
    new Response(null, { status: 307, headers: { Location: 'https://other.example.test/redirected' } })
  );

  await assert.rejects(setlistfmClient.searchSetlist('fixture-id', 'fixture-key'), {
    message: 'Blocked cross-origin redirect from api.setlist.fm',
  });
  assert.equal(fetchPage.mock.callCount(), 1);
});
