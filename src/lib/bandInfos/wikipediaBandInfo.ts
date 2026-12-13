import { DataFetcher } from '../../types/DataFetcher';
import { normalizeWikipediaTitle, wikipediaClient } from '../clients/wikipediaClient';
import { parseHtml } from '../parseHtml';
import { sanitizeHtml } from '../sanitizeHtml';

const excludedSections = new Set([
  'references',
  'notes',
  'citations',
  'sources',
  'bibliography',
  'further reading',
  'external links',
  'see also',
  'read in another language',
]);
const navigationControls = [
  '.metadata',
  '.mw-editsection',
  '.edit-page',
  '.mw-jump-link',
  '.mw-references-wrap',
  '.reflist',
  '.navbox',
  '.vertical-navbox',
  '.hatnote',
  '.ambox',
  '.toc',
  '.shortdescription',
  'sup.reference',
  '[title="Jump back a section"]',
  '[aria-label="Jump back a section"]',
].join(', ');

const editionSuffix =
  /\s+\((?:(?:\d{4}\s+)?remaster(?:ed)?|(?:deluxe|expanded|special|anniversary)(?: edition)?)\)$/i;

const isAlbumLink = (link: Element, articleUrl: string, release: string): boolean => {
  const href = link.getAttribute('href');
  if (
    normalizeWikipediaTitle(link.textContent ?? '') !== release ||
    !href ||
    !URL.canParse(href, articleUrl)
  ) {
    return false;
  }

  const url = new URL(href, articleUrl);
  if (!/^en\.(?:m\.)?wikipedia\.org$/.test(url.hostname) || !url.pathname.startsWith('/wiki/')) {
    return false;
  }

  try {
    const title = normalizeWikipediaTitle(
      decodeURIComponent(url.pathname.slice(6)).replace(/_/g, ' ')
    );
    const qualifiedAlbum =
      title.startsWith(`${release} (`) &&
      /(?:^|\s)(?:album|ep)\)$/.test(title.slice(release.length + 2));
    return qualifiedAlbum || (title === release && Boolean(link.closest('i, em')));
  } catch {
    return false;
  }
};

const containsDiscographyEntry = (content: Element, release: string): boolean => {
  const hasEntry = (container: Element): boolean =>
    [...container.querySelectorAll('a, i, em, li, th, td')].some(
      (entry) =>
        normalizeWikipediaTitle(entry.textContent ?? '').replace(/ \(\d{4}\)$/, '') === release
    );

  for (const heading of content.querySelectorAll('h2')) {
    if (
      !/^(?:selected |partial )?discography$/.test(
        normalizeWikipediaTitle(heading.textContent ?? '')
      )
    ) {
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

const startsArticleSection = (block: Element): boolean =>
  block.matches('h2, .mw-heading2') ||
  Boolean(block.querySelector(':scope > h2, :scope > .mw-heading > h2'));

const getArticleContent = (content: Element, articleUrl: string): string | undefined => {
  const articleBody =
    content.querySelector('.mw-parser-output') ??
    content.querySelector('#mw-content-text') ??
    content;
  const cleanedBody = articleBody.cloneNode(true) as Element;

  cleanedBody.querySelectorAll(navigationControls).forEach((element) => element.remove());
  cleanedBody.querySelectorAll('h2').forEach((heading) => {
    if (!excludedSections.has(normalizeWikipediaTitle(heading.textContent ?? ''))) {
      return;
    }

    const section = heading.closest('section, .section');
    if (section) {
      section.remove();
      return;
    }

    const headingBlock = heading.closest('.mw-heading') ?? heading;
    for (let block = headingBlock.nextElementSibling; block && !startsArticleSection(block); ) {
      const nextBlock = block.nextElementSibling;
      block.remove();
      block = nextBlock;
    }
    headingBlock.remove();
  });

  cleanedBody.querySelectorAll('a[href]').forEach((link) => {
    const href = link.getAttribute('href');
    if (href && URL.canParse(href, articleUrl)) {
      link.setAttribute('href', new URL(href, articleUrl).href);
    }
  });

  const html = sanitizeHtml(cleanedBody.innerHTML.trim());
  return html.trim() ? html : undefined;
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
  const wikipediaBody = await wikipediaClient.getBandInfoPageHtml(article.title);
  const wikipediaDom = parseHtml(wikipediaBody);

  const content =
    wikipediaDom.querySelector('.mw-parser-output') ?? wikipediaDom.querySelector('#content');
  if (!content) {
    return;
  }

  const release = normalizeWikipediaTitle(album);
  if (
    release &&
    ![...content.querySelectorAll('a[href]')].some((link) =>
      isAlbumLink(link, article.url, release)
    ) &&
    !containsDiscographyEntry(content, release)
  ) {
    return;
  }
  return getArticleContent(content, article.url);
};
