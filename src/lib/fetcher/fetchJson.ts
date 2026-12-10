import { fetchBody } from './fetchBody';

export const fetchJson = <T>(url: string, options?: RequestInit): Promise<T> =>
  fetchBody<T>(url, (response) => response.json(), 'JSON', options);
