import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseHtml } from './parseHtml';

test('reports invalid CSS without logging the stylesheet or stack', ({ mock }) => {
  const warn = mock.method(console, 'warn', () => {});
  const error = mock.method(console, 'error', () => {});

  const document = parseHtml('<style>}</style><p>Biography</p>');

  assert.equal(document.querySelector('p')?.textContent, 'Biography');
  assert.deepEqual(warn.mock.calls.map((call) => call.arguments), [
    ['Could not parse CSS stylesheet'],
  ]);
  assert.equal(error.mock.callCount(), 0);
});
