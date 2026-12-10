import { DataFetcher } from '../../types/DataFetcher';
import { wikipediaClient } from '../clients/wikipediaClient';
import { parseHtml } from '../parseHtml';

export const wikipediaBandInfo: DataFetcher<string> = async (songInfo) => {
  if (!songInfo || !songInfo.artist) {
    return;
  }
  const pageUrl = await wikipediaClient.searchBandPageUrl(songInfo.artist);

  if (!pageUrl) {
    return;
  }
  const wikipediaBody = await wikipediaClient.getBandInfoPageHtml(pageUrl);
  const wikipediaDom = parseHtml(wikipediaBody);

  if (
    !wikipediaDom
      .querySelector('h1')
      ?.textContent?.toLocaleLowerCase()
      .includes(songInfo.artist.toLocaleLowerCase())
  ) {
    return;
  }
  (wikipediaDom.querySelectorAll('.section') as NodeListOf<HTMLDivElement>).forEach((section) => {
    if (
      section.textContent &&
      section.textContent.match(
        /^[References|Read in another language|External links|Bibliography]/i
      )
    ) {
      section.parentNode?.removeChild(section);
    }
  });
  wikipediaDom
    .querySelectorAll('.metadata')
    .forEach((metadata) => metadata.parentNode?.removeChild(metadata));
  wikipediaDom
    .querySelectorAll('script')
    .forEach((script) => script.parentNode?.removeChild(script));
  return wikipediaDom
    .querySelector('#content')
    ?.innerHTML.replace(/Jump back a section/g, '')
    .replace(/Edit/g, '')
    .trim();
};
