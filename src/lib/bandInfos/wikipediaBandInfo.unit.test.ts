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

  assert.deepEqual(
    search.mock.calls.map((call) => call.arguments),
    [['Pain of Salvation', 'Entropia']]
  );
  assert.deepEqual(
    getPage.mock.calls.map((call) => call.arguments),
    [['Pain of Salvation']]
  );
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
    if (url.searchParams.get('action') === 'query') {
      return Response.json({
        query: {
          pages: [
            {
              title: 'Tool',
              index: 1,
              pageprops: { 'wikibase-shortdesc': 'Device used to perform a task' },
            },
            { title: 'Tool (disambiguation)', index: 2, pageprops: { disambiguation: '' } },
            {
              title: 'Tool (album)',
              index: 3,
              pageprops: { 'wikibase-shortdesc': 'Album by a rock band' },
            },
            { title: 'Toolbox (band)', index: 4, pageprops: { 'wikibase-shortdesc': 'Rock band' } },
            {
              title: 'Tool (band)',
              index: 5,
              pageprops: { 'wikibase-shortdesc': 'American rock band' },
            },
          ],
        },
      });
    }

    return Response.json({
      parse: {
        title: 'Tool (band)',
        text: '<div class="mw-parser-output"><p>Band biography for <i><a href="/wiki/%C3%86nima">Ænima</a></i></p></div>',
      },
    });
  });

  const bandInfo = await wikipediaBandInfo({ artist: 'Tool', album: 'Ænima', title: 'Stinkfist' });

  assert.match(bandInfo ?? '', /Band biography for/);
  const urls = fetchPage.mock.calls.map((call) => new URL(String(call.arguments[0])));
  assert.equal(urls[0].searchParams.get('gsrsearch'), '"Tool" "Ænima"');
  assert.equal(urls[1].searchParams.get('action'), 'parse');
  assert.equal(urls[1].searchParams.get('page'), 'Tool (band)');
  assert.equal(fetchPage.mock.callCount(), 2);
});

test('returns no article when parsed HTML has no article body', async ({ mock }) => {
  mock.method(wikipediaClient, 'searchBandPage', async () => ({
    title: 'Yes (band)',
    url: 'https://en.m.wikipedia.org/wiki/Yes_(band)',
  }));
  mock.method(wikipediaClient, 'getBandInfoPageHtml', async () => '<p>Unrelated content</p>');

  assert.equal(
    await wikipediaBandInfo({ artist: 'Yes', album: 'Fragile', title: 'Roundabout' }),
    undefined
  );
});

test('keeps band details while removing Wikipedia navigation and sources', async ({ mock }) => {
  mock.method(wikipediaClient, 'searchBandPage', async () => ({
    title: 'Yes (band)',
    url: 'https://en.m.wikipedia.org/wiki/Yes_(band)',
  }));
  mock.method(
    wikipediaClient,
    'getBandInfoPageHtml',
    async () => `
    <h1>Yes (band)</h1>
    <main id="content">
      <nav><p>Site navigation</p></nav>
      <div class="mw-parser-output">
        <table class="infobox"><tr><td>English rock band</td></tr></table>
        <p><b>Yes</b> are an English band.<sup class="reference">[1]</sup></p>
        <p>They formed in London and released <a href="/wiki/Fragile_(Yes_album)">Fragile</a>.</p>
        <section><h2>History<span class="mw-editsection">Edit</span></h2><p>Long history text</p></section>
        <section><h2>Members</h2><ul><li>Jon Anderson</li></ul></section>
        <section><h2>Discography</h2><ul><li>Fragile (1971)</li></ul></section>
        <section><h2>References</h2><p>Source details</p></section>
      </div>
    </main>
  `
  );

  const biography = await wikipediaBandInfo({
    artist: 'Yes',
    album: 'Fragile',
    title: 'Roundabout',
  });
  assert.ok(biography);
  assert.match(biography, /English rock band/);
  assert.match(biography, /Long history text/);
  assert.match(biography, /Jon Anderson/);
  assert.match(biography, /Fragile \(1971\)/);
  assert.match(biography, /https:\/\/en\.m\.wikipedia\.org\/wiki\/Fragile_\(Yes_album\)/);
  assert.doesNotMatch(biography, /Site navigation|Source details|Edit|\[1\]/);
});

test('keeps a discography when an article has no introductory paragraphs', async ({ mock }) => {
  mock.method(wikipediaClient, 'searchBandPage', async () => ({
    title: 'Yes (band)',
    url: 'https://en.m.wikipedia.org/wiki/Yes_(band)',
  }));
  mock.method(
    wikipediaClient,
    'getBandInfoPageHtml',
    async () =>
      '<h1>Yes (band)</h1><main id="content"><section><h2>Discography</h2><ul><li>Fragile (1971)</li></ul></section></main>'
  );

  assert.match(
    (await wikipediaBandInfo({ artist: 'Yes', album: 'Fragile', title: 'Roundabout' })) ?? '',
    /Fragile \(1971\)/
  );
});

test('removes a flat reference section without removing the next section', async ({ mock }) => {
  mock.method(wikipediaClient, 'searchBandPage', async () => ({
    title: 'Yes (band)',
    url: 'https://en.m.wikipedia.org/wiki/Yes_(band)',
  }));
  mock.method(
    wikipediaClient,
    'getBandInfoPageHtml',
    async () => `
    <h1>Yes (band)</h1>
    <main id="content">
      <div class="mw-parser-output">
        <p>Yes recorded <a href="/wiki/Fragile_(album)">Fragile</a>.</p>
        <div class="mw-heading mw-heading2"><h2>References</h2></div>
        <ol><li>Reference entry</li></ol>
        <div class="mw-heading mw-heading2"><h2>Discography</h2></div>
        <ul><li>Fragile (1971)</li></ul>
      </div>
    </main>
  `
  );

  const bandInfo = await wikipediaBandInfo({
    artist: 'Yes',
    album: 'Fragile',
    title: 'Roundabout',
  });
  assert.match(bandInfo ?? '', /Fragile \(1971\)/);
  assert.doesNotMatch(bandInfo ?? '', /Reference entry|References/);
});

test('Wikipedia returns no article when the release search still matches two bands', async ({
  mock,
}) => {
  const fetchPage = mock.method(
    globalThis,
    'fetch',
    async (): Promise<Response> =>
      Response.json({
        query: {
          pages: [
            {
              title: 'Ghost (Swedish band)',
              pageprops: { 'wikibase-shortdesc': 'Swedish rock band' },
            },
            {
              title: 'Ghost (Japanese band)',
              pageprops: { 'wikibase-shortdesc': 'Japanese rock group' },
            },
          ],
        },
      })
  );

  assert.equal(
    await wikipediaBandInfo({ artist: 'Ghost', album: 'Unknown', title: 'Track' }),
    undefined
  );
  assert.equal(fetchPage.mock.callCount(), 1);
});

test('Wikipedia rejects an ordinary use of the requested release title', async ({ mock }) => {
  mock.method(wikipediaClient, 'searchBandPage', async () => ({
    title: 'Ghost (Swedish band)',
    url: 'https://en.m.wikipedia.org/wiki/Ghost_(Swedish_band)',
  }));
  mock.method(
    wikipediaClient,
    'getBandInfoPageHtml',
    async () =>
      '<h1>Ghost (Swedish band)</h1><main id="content"><p>One of the musicians toured in 2010.</p></main>'
  );

  assert.equal(
    await wikipediaBandInfo({ artist: 'Ghost', album: 'One', title: 'Track' }),
    undefined
  );
});
