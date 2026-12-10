import { fetchBody } from './fetchBody';

export const fetchString = (url: string, options?: RequestInit): Promise<string> =>
  fetchBody(url, (response) => response.text(), 'text', options);
