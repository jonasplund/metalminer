import assert from 'node:assert/strict';
import { test } from 'node:test';
import { wikipediaClient } from './wikipediaClient';

const articleTitle = 'Example';
const parsedArticle = {
  parse: { title: articleTitle, text: '<div class="mw-parser-output">Article</div>' },
};

test('Wikipedia identifies itself and retries a throttled request once', async ({ mock }) => {
  const fetchPage = mock.method(
    globalThis,
    'fetch',
    async (): Promise<Response> => Response.json(parsedArticle)
  );
  fetchPage.mock.mockImplementationOnce(
    async () => new Response(null, { status: 429, headers: { 'Retry-After': '0' } })
  );

  assert.equal(await wikipediaClient.getBandInfoPageHtml(articleTitle), parsedArticle.parse.text);
  assert.equal(fetchPage.mock.callCount(), 2);
  for (const call of fetchPage.mock.calls) {
    const userAgent = new Headers(call.arguments[1]?.headers).get('User-Agent');
    assert.match(userAgent ?? '', /^MetalMiner\/3 \(https:\/\//);
    const url = new URL(String(call.arguments[0]));
    assert.equal(url.pathname, '/w/api.php');
    assert.equal(url.searchParams.get('action'), 'parse');
    assert.equal(url.searchParams.get('page'), articleTitle);
    assert.equal(url.searchParams.get('prop'), 'text');
    assert.equal(url.searchParams.get('disableeditsection'), '1');
  }
});

test('Wikipedia rejects parse responses for a different article', async ({ mock }) => {
  mock.method(
    globalThis,
    'fetch',
    async (): Promise<Response> =>
      Response.json({ parse: { title: 'Different band', text: parsedArticle.parse.text } })
  );

  await assert.rejects(wikipediaClient.getBandInfoPageHtml(articleTitle), {
    message: 'Wikipedia returned invalid article data',
  });
});

test('Wikipedia preserves the 503 status during a cooldown and honors the retry date', async ({
  mock,
}) => {
  let now = Math.ceil(Date.now() / 1000) * 1000 + 1000;
  mock.method(Date, 'now', () => now);
  const retryAt = new Date(now + 60_000).toUTCString();
  const fetchPage = mock.method(
    globalThis,
    'fetch',
    async (): Promise<Response> => Response.json(parsedArticle)
  );
  fetchPage.mock.mockImplementationOnce(
    async () => new Response(null, { status: 503, headers: { 'Retry-After': retryAt } })
  );

  await assert.rejects(wikipediaClient.getBandInfoPageHtml(articleTitle), {
    status: 503,
    retryAfterMs: 60_000,
  });
  await assert.rejects(wikipediaClient.searchBandPage('Example', 'Album'), {
    status: 503,
    retryAfterMs: 60_000,
  });
  assert.equal(fetchPage.mock.callCount(), 1);

  now += 60_000;
  assert.equal(await wikipediaClient.getBandInfoPageHtml(articleTitle), parsedArticle.parse.text);
  assert.equal(fetchPage.mock.callCount(), 2);
});
