import assert from 'node:assert/strict';
import { test } from 'node:test';
import { metalArchivesClient } from '../clients/metalArchivesClient';
import { metalArchivesBandInfo } from './metalArchivesBandInfo';

test('uses the band ID from the Metal Archives album search to fetch band info', async ({ mock }) => {
  const searchAlbums = mock.method(metalArchivesClient, 'searchAlbums', async () => ({
    error: '',
    iTotalDisplayRecords: 3,
    iTotalRecords: 3,
    sEcho: 0,
    aaData: [
      ['<a href="/bands/Pain_of_Salvation_Tribute/42">Pain of Salvation Tribute</a>', 'Entropia'],
      ['<a href="/bands/Pain_of_Salvation/43">Pain of Salvation</a>', 'Entropia Live'],
      ['<a href="/bands/Pain_of_Salvation/371">Pain of Salvation</a>', '<a href="/albums/371">Entropia</a>'],
    ],
  }));
  const getBandInfo = mock.method(metalArchivesClient, 'getBandInfo', async () =>
    '<p style="color: red">Band <strong>biography</strong></p><script>untrusted</script>'
  );

  const bandInfo = await metalArchivesBandInfo({
    artist: 'Pain of Salvation',
    album: 'Entropia',
    title: '01 - ! (Foreword)',
  });

  assert.deepEqual(searchAlbums.mock.calls.map((call) => call.arguments), [
    ['Entropia', 'Pain of Salvation'],
  ]);
  assert.deepEqual(getBandInfo.mock.calls.map((call) => call.arguments), [['371']]);
  assert.equal(bandInfo, '<p>Band <strong>biography</strong></p>');
});
