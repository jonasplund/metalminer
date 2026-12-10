import { DataFetcher } from '../../types/DataFetcher';
import { normalizeWikipediaTitle, wikipediaClient } from '../clients/wikipediaClient';
import { parseHtml } from '../parseHtml';
import { sanitizeHtml } from '../sanitizeHtml';

const excludedSections = new Set([
  'references',
  'read in another language',
  'external links',
  'bibliography',
]);
const navigationControls = [
  '.metadata',
  '.mw-editsection',
  '.edit-page',
  '.mw-jump-link',
  '[title="Jump back a section"]',
  '[aria-label="Jump back a section"]',
].join(', ');

export const wikipediaBandInfo: DataFetcher<string> = async (songInfo) => {
  if (!songInfo || !songInfo.artist) {
    return;
  }
  const article = await wikipediaClient.searchBandPage(songInfo.artist);

  if (!article) {
    return;
  }
  const wikipediaBody = await wikipediaClient.getBandInfoPageHtml(article.url);
  const wikipediaDom = parseHtml(wikipediaBody);

  const heading = wikipediaDom.querySelector('h1')?.textContent;
  if (!heading || normalizeWikipediaTitle(heading) !== normalizeWikipediaTitle(article.title)) {
    return;
  }
  const content = wikipediaDom.querySelector('#content');
  if (!content) {
    return;
  }

  content.querySelectorAll(navigationControls).forEach((element) => element.remove());
  content.querySelectorAll('section, .section').forEach((section) => {
    const sectionHeading = section.querySelector(
      ':scope > :is(h2, h3, h4, h5, h6), :scope > .mw-heading > :is(h2, h3, h4, h5, h6)'
    )?.textContent;
    if (sectionHeading && excludedSections.has(normalizeWikipediaTitle(sectionHeading))) {
      section.remove();
    }
  });

  content.querySelectorAll('a[href]').forEach((link) => {
    const href = link.getAttribute('href');
    if (href && URL.canParse(href, article.url)) {
      link.setAttribute('href', new URL(href, article.url).href);
    }
  });

  return sanitizeHtml(content.innerHTML.trim());
};
