import { fetchBody, FetchOptions } from './fetchBody';

export const fetchJson = <T>(url: string, options?: FetchOptions): Promise<T> =>
  fetchBody<T>(url, (response) => response.json(), 'JSON', options);
