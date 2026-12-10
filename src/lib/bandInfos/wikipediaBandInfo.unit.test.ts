import assert from 'node:assert/strict';
import { test } from 'node:test';
import { wikipediaClient } from '../clients/wikipediaClient';
import { wikipediaBandInfo } from './wikipediaBandInfo';

test('follows the Wikipedia search result and extracts the biography', async ({ mock }) => {
  const url = 'https://en.wikipedia.org/wiki/Pain_of_Salvation';
  const search = mock.method(wikipediaClient, 'searchBandPageUrl', async () => url);
  const getPage = mock.method(
    wikipediaClient,
    'getBandInfoPageHtml',
    async () =>
      '<h1>Pain of Salvation</h1><main id="content"><p>Band <a href="https://example.test/">biography</a></p><iframe></iframe></main>'
  );

  const bandInfo = await wikipediaBandInfo({
    artist: 'Pain of Salvation',
    album: 'Entropia',
    title: '01 - ! (Foreword)',
  });

  assert.deepEqual(search.mock.calls.map((call) => call.arguments), [['Pain of Salvation']]);
  assert.deepEqual(getPage.mock.calls.map((call) => call.arguments), [[url]]);
  assert.equal(bandInfo, '<p>Band <a href="https://example.test/">biography</a></p>');
});

test('returns no biography when Wikipedia has no search result', async ({ mock }) => {
  mock.method(wikipediaClient, 'searchBandPageUrl', async () => undefined);
  const getPage = mock.method(wikipediaClient, 'getBandInfoPageHtml', async () => '');

  const bandInfo = await wikipediaBandInfo({
    artist: 'Unknown band',
    album: 'Unknown album',
    title: 'Unknown song',
  });

  assert.equal(bandInfo, undefined);
  assert.equal(getPage.mock.callCount(), 0);
});
