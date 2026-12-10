import { JSDOM, VirtualConsole } from 'jsdom';

export const parseHtml = (html: string): Document => {
  const virtualConsole = new VirtualConsole().forwardTo(console, { jsdomErrors: 'none' });
  virtualConsole.on('jsdomError', (error: Error & { type?: string }) => {
    if (error.type === 'css-parsing') {
      console.warn(error.message);
      return;
    }

    console.error(error);
  });

  return new JSDOM(html, { virtualConsole }).window.document;
};
