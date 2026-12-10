import { JSDOM, VirtualConsole } from 'jsdom';

export const parseHtml = (html: string): Document => {
  const virtualConsole = new VirtualConsole().sendTo(console, { omitJSDOMErrors: true });
  virtualConsole.on('jsdomError', (error: Error & { type?: string; detail?: unknown }) => {
    if (error.type === 'css parsing') {
      console.warn(error.message);
      return;
    }

    console.error(error.stack, error.detail);
  });

  return new JSDOM(html, { virtualConsole }).window.document;
};
