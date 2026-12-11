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

const editionSuffix =
  /\s+\((?:(?:\d{4}\s+)?remaster(?:ed)?|(?:deluxe|expanded|special|anniversary)(?: edition)?)\)$/i;

const isAlbumLink = (link: Element, articleUrl: string, release: string): boolean => {
  const href = link.getAttribute('href');
  if (normalizeWikipediaTitle(link.textContent ?? '') !== release || !href || !URL.canParse(href, articleUrl)) {
    return false;
  }

  const url = new URL(href, articleUrl);
  if (!/^en\.(?:m\.)?wikipedia\.org$/.test(url.hostname) || !url.pathname.startsWith('/wiki/')) {
    return false;
  }

  try {
    const title = normalizeWikipediaTitle(decodeURIComponent(url.pathname.slice(6)).replace(/_/g, ' '));
    const qualifiedAlbum = title.startsWith(`${release} (`) &&
      /(?:^|\s)(?:album|ep)\)$/.test(title.slice(release.length + 2));
    return qualifiedAlbum || (title === release && Boolean(link.closest('i, em')));
  } catch {
    return false;
  }
};

const containsDiscographyEntry = (content: Element, release: string): boolean => {
  const hasEntry = (container: Element): boolean =>
    [...container.querySelectorAll('a, i, em, li, th, td')].some((entry) =>
      normalizeWikipediaTitle(entry.textContent ?? '').replace(/ \(\d{4}\)$/, '') === release
    );

  for (const heading of content.querySelectorAll('h2')) {
    if (!/^(?:selected |partial )?discography$/.test(normalizeWikipediaTitle(heading.textContent ?? ''))) {
      continue;
    }

    const section = heading.closest('section, .section');
    if (section) {
      if (hasEntry(section)) {
        return true;
      }
      continue;
    }

    const headingBlock = heading.closest('.mw-heading') ?? heading;
    for (let block = headingBlock.nextElementSibling; block; block = block.nextElementSibling) {
      if (block.matches('h2, .mw-heading2') || block.querySelector('h2')) {
        break;
      }
      if (hasEntry(block)) {
        return true;
      }
    }
  }

  return false;
};

export const wikipediaBandInfo: DataFetcher<string> = async (songInfo) => {
  if (!songInfo || !songInfo.artist) {
    return;
  }
  const album = songInfo.album.trim().replace(editionSuffix, '');
  const article = await wikipediaClient.searchBandPage(songInfo.artist, album);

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

  const release = normalizeWikipediaTitle(album);
  content.querySelectorAll(navigationControls).forEach((element) => element.remove());
  if (
    release &&
    ![...content.querySelectorAll('a[href]')].some((link) => isAlbumLink(link, article.url, release)) &&
    !containsDiscographyEntry(content, release)
  ) {
    return;
  }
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
