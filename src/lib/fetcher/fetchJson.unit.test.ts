import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fetchJson } from './fetchJson';
import { fetchString } from './fetchString';

const url = 'https://example.test/search?key=fixture-key';

test('JSON fetch reports HTTP failures without including the URL query or body', async ({ mock }) => {
  mock.method(globalThis, 'fetch', async (): Promise<Response> =>
    new Response('body with fixture-key', { status: 403 })
  );
  await assert.rejects(fetchJson(url), { message: 'example.test returned HTTP 403', status: 403 });
});

test('JSON fetch reports malformed responses without including their contents', async ({ mock }) => {
  mock.method(globalThis, 'fetch', async (): Promise<Response> =>
    new Response('body with fixture-key')
  );
  await assert.rejects(fetchJson(url), { message: 'example.test returned invalid JSON' });
});

test('JSON fetch reports known provider errors and omits unrecognized response fields', async ({ mock }) => {
  mock.method(globalThis, 'fetch', async (): Promise<Response> =>
    Response.json({
      error: {
        message: 'raw provider message containing fixture-key',
        details: [{ reason: 'fixture-key' }, { reason: 'SERVICE_DISABLED' }],
      },
    }, { status: 403 })
  );
  await assert.rejects(fetchJson('https://youtube.googleapis.com/youtube/v3/search?key=fixture-key'), {
    message: 'youtube.googleapis.com returned HTTP 403 (YouTube Data API is disabled for this Google Cloud project)',
  });
});

test('the request deadline also covers reading the response body', async ({ mock }) => {
  const deadline = new AbortController();
  const timeout = mock.method(AbortSignal, 'timeout', () => deadline.signal);
  mock.method(globalThis, 'fetch', async (_url: string, options: RequestInit): Promise<Response> => {
    const response = new Response();
    response.json = () => new Promise<never>((_resolve, reject) => {
      options.signal?.addEventListener('abort', () => reject(new Error('interrupted body read')));
      deadline.abort();
    });
    return response;
  });

  await assert.rejects(fetchJson(url), { message: 'Request to example.test timed out after 10 seconds' });
  assert.deepEqual(timeout.mock.calls.map((call) => call.arguments), [[10_000]]);
});

test('HTML fetch rejects an HTTP error page without returning its content', async ({ mock }) => {
  mock.method(globalThis, 'fetch', async (): Promise<Response> =>
    new Response('<h1>Unavailable</h1>', { status: 503 })
  );
  await assert.rejects(fetchString(url), { message: 'example.test returned HTTP 503' });
});
