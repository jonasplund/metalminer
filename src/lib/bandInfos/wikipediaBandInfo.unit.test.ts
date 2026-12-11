import assert from 'node:assert/strict';
import { test } from 'node:test';
import { wikipediaClient } from '../clients/wikipediaClient';
import { wikipediaBandInfo } from './wikipediaBandInfo';

test('follows the Wikipedia search result and extracts the biography', async ({ mock }) => {
  const url = 'https://en.wikipedia.org/wiki/Pain_of_Salvation';
  const search = mock.method(wikipediaClient, 'searchBandPage', async () => ({
    title: 'Pain of Salvation',
    url,
  }));
  const getPage = mock.method(
    wikipediaClient,
    'getBandInfoPageHtml',
    async () =>
      '<h1>Pain of Salvation</h1><main id="content"><p>Band <a href="/wiki/Entropia_(album)">Entropia</a> <a href="#History">history</a></p><iframe></iframe></main>'
  );

  const bandInfo = await wikipediaBandInfo({
    artist: 'Pain of Salvation',
    album: 'Entropia (Remastered)',
    title: '01 - ! (Foreword)',
  });

  assert.deepEqual(search.mock.calls.map((call) => call.arguments), [['Pain of Salvation', 'Entropia']]);
  assert.deepEqual(getPage.mock.calls.map((call) => call.arguments), [[url]]);
  assert.equal(
    bandInfo,
    '<p>Band <a href="https://en.wikipedia.org/wiki/Entropia_(album)">Entropia</a> <a href="https://en.wikipedia.org/wiki/Pain_of_Salvation#History">history</a></p>'
  );
});

test('returns no biography when Wikipedia has no search result', async ({ mock }) => {
  mock.method(wikipediaClient, 'searchBandPage', async () => undefined);
  const getPage = mock.method(wikipediaClient, 'getBandInfoPageHtml', async () => '');

  const bandInfo = await wikipediaBandInfo({
    artist: 'Unknown band',
    album: 'Unknown album',
    title: 'Unknown song',
  });

  assert.equal(bandInfo, undefined);
  assert.equal(getPage.mock.callCount(), 0);
});

test('skips unrelated and disambiguation pages even when their titles match', async ({ mock }) => {
  const fetchPage = mock.method(globalThis, 'fetch', async (input: string): Promise<Response> => {
    const url = new URL(input);
    if (url.pathname === '/w/api.php') {
      return Response.json({
        query: {
          pages: [
            { title: 'Tool', index: 1, pageprops: { 'wikibase-shortdesc': 'Device used to perform a task' } },
            { title: 'Tool (disambiguation)', index: 2, pageprops: { disambiguation: '' } },
            { title: 'Tool (album)', index: 3, pageprops: { 'wikibase-shortdesc': 'Album by a rock band' } },
            { title: 'Toolbox (band)', index: 4, pageprops: { 'wikibase-shortdesc': 'Rock band' } },
            { title: 'Tool (band)', index: 5, pageprops: { 'wikibase-shortdesc': 'American rock band' } },
          ],
        },
      });
    }

    return new Response('<h1>Tool (band)</h1><main id="content"><p>Band biography for <i><a href="/wiki/%C3%86nima">Ænima</a></i></p></main>');
  });

  const bandInfo = await wikipediaBandInfo({ artist: 'Tool', album: 'Ænima', title: 'Stinkfist' });

  assert.match(bandInfo ?? '', /Band biography for/);
  const urls = fetchPage.mock.calls.map((call) => new URL(String(call.arguments[0])));
  assert.equal(urls[0].searchParams.get('gsrsearch'), '"Tool" "Ænima"');
  assert.equal(decodeURIComponent(urls[1].pathname), '/wiki/Tool_(band)');
  assert.equal(fetchPage.mock.callCount(), 2);
});

test('rejects a downloaded page whose heading does not match the selected article', async ({ mock }) => {
  mock.method(wikipediaClient, 'searchBandPage', async () => ({
    title: 'Yes (band)',
    url: 'https://en.m.wikipedia.org/wiki/Yes_(band)',
  }));
  mock.method(wikipediaClient, 'getBandInfoPageHtml', async () =>
    '<h1>Yes</h1><main id="content"><p>Unrelated article</p></main>'
  );

  assert.equal(await wikipediaBandInfo({ artist: 'Yes', album: 'Fragile', title: 'Roundabout' }), undefined);
});

test('removes Wikipedia navigation and reference sections without changing biography text', async ({ mock }) => {
  mock.method(wikipediaClient, 'searchBandPage', async () => ({
    title: 'Yes (band)',
    url: 'https://en.m.wikipedia.org/wiki/Yes_(band)',
  }));
  mock.method(wikipediaClient, 'getBandInfoPageHtml', async () => `
    <h1>Yes (band)</h1>
    <main id="content">
      <section class="section">
        <h2>History<span class="mw-editsection">Edit</span></h2>
        <p>Special Edition</p>
        <a title="Jump back a section" href="#history">Jump back a section</a>
      </section>
      <section><h2>Discography</h2><ul><li>Fragile (1971)</li></ul></section>
      <section><div class="mw-heading"><h2>References</h2></div><p>Source details</p></section>
    </main>
  `);

  const biography = await wikipediaBandInfo({ artist: 'Yes', album: 'Fragile', title: 'Roundabout' });
  assert.ok(biography);
  assert.ok(biography.includes('<h2>History</h2>'));
  assert.ok(biography.includes('<p>Special Edition</p>'));
  assert.doesNotMatch(biography, /References|Source details|Jump back a section|mw-editsection/);
});

test('Wikipedia returns no article when the release search still matches two bands', async ({ mock }) => {
  const fetchPage = mock.method(globalThis, 'fetch', async (): Promise<Response> =>
    Response.json({
      query: {
        pages: [
          { title: 'Ghost (Swedish band)', pageprops: { 'wikibase-shortdesc': 'Swedish rock band' } },
          { title: 'Ghost (Japanese band)', pageprops: { 'wikibase-shortdesc': 'Japanese rock group' } },
        ],
      },
    })
  );

  assert.equal(await wikipediaBandInfo({ artist: 'Ghost', album: 'Unknown', title: 'Track' }), undefined);
  assert.equal(fetchPage.mock.callCount(), 1);
});

test('Wikipedia rejects an ordinary use of the requested release title', async ({ mock }) => {
  mock.method(wikipediaClient, 'searchBandPage', async () => ({
    title: 'Ghost (Swedish band)',
    url: 'https://en.m.wikipedia.org/wiki/Ghost_(Swedish_band)',
  }));
  mock.method(wikipediaClient, 'getBandInfoPageHtml', async () =>
    '<h1>Ghost (Swedish band)</h1><main id="content"><p>One of the musicians toured in 2010.</p></main>'
  );

  assert.equal(
    await wikipediaBandInfo({ artist: 'Ghost', album: 'One', title: 'Track' }),
    undefined
  );
});
