import assert from 'node:assert/strict';
import { test } from 'node:test';
import { wikipediaClient } from './wikipediaClient';

const articleUrl = 'https://en.m.wikipedia.org/wiki/Example';

test('Wikipedia identifies itself and retries a throttled request once', async ({ mock }) => {
  const fetchPage = mock.method(globalThis, 'fetch', async (): Promise<Response> =>
    new Response('Article')
  );
  fetchPage.mock.mockImplementationOnce(async () =>
    new Response(null, { status: 429, headers: { 'Retry-After': '0' } })
  );

  assert.equal(await wikipediaClient.getBandInfoPageHtml(articleUrl), 'Article');
  assert.equal(fetchPage.mock.callCount(), 2);
  for (const call of fetchPage.mock.calls) {
    const userAgent = new Headers(call.arguments[1]?.headers).get('User-Agent');
    assert.match(userAgent ?? '', /^MetalMiner\/3 \(https:\/\//);
  }
});

test('Wikipedia preserves the 503 status during a cooldown and honors the retry date', async ({ mock }) => {
  let now = Math.ceil(Date.now() / 1000) * 1000 + 1000;
  mock.method(Date, 'now', () => now);
  const retryAt = new Date(now + 60_000).toUTCString();
  const fetchPage = mock.method(globalThis, 'fetch', async (): Promise<Response> =>
    new Response('Article')
  );
  fetchPage.mock.mockImplementationOnce(async () =>
    new Response(null, { status: 503, headers: { 'Retry-After': retryAt } })
  );

  await assert.rejects(wikipediaClient.getBandInfoPageHtml(articleUrl), { status: 503, retryAfterMs: 60_000 });
  await assert.rejects(wikipediaClient.searchBandPage('Example', 'Album'), { status: 503, retryAfterMs: 60_000 });
  assert.equal(fetchPage.mock.callCount(), 1);

  now += 60_000;
  assert.equal(await wikipediaClient.getBandInfoPageHtml(articleUrl), 'Article');
  assert.equal(fetchPage.mock.callCount(), 2);
});
