import { ProviderRequestError } from './providerRequestError';

const requestTimeoutMs = 10_000;
const metalArchivesRequestIntervalMs = 3000;
const redirectStatuses = new Set([301, 302, 303, 307, 308]);
const maximumRedirects = 20;
let metalArchivesQueue: Promise<void> = Promise.resolve();
let nextMetalArchivesRequestAt = 0;

const waitForMetalArchivesRequestSlot = async (): Promise<void> => {
  const previousRequest = metalArchivesQueue;
  let releaseRequest: () => void = () => undefined;
  metalArchivesQueue = new Promise<void>((resolveRequest) => {
    releaseRequest = resolveRequest;
  });
  await previousRequest;
  try {
    const delay = Math.max(0, nextMetalArchivesRequestAt - Date.now());
    if (delay) {
      await new Promise<void>((resolveDelay) => setTimeout(resolveDelay, delay));
    }
    nextMetalArchivesRequestAt = Date.now() + metalArchivesRequestIntervalMs;
  } finally {
    releaseRequest();
  }
};

export interface FetchOptions extends RequestInit {
  sameOriginRedirects?: boolean;
}

const fetchSameOrigin = async (initialUrl: URL, options: RequestInit): Promise<Response> => {
  let url = initialUrl;
  for (let redirects = 0; ; redirects++) {
    const response = await fetch(url.href, { ...options, redirect: 'manual' });
    const location = response.headers.get('location');
    if (!redirectStatuses.has(response.status) || !location) {
      return response;
    }

    await response.body?.cancel();
    if (redirects >= maximumRedirects || !URL.canParse(location, url)) {
      throw new ProviderRequestError(
        `Could not follow a redirect from ${initialUrl.hostname}`,
        response.status
      );
    }

    const nextUrl = new URL(location, url);
    if (nextUrl.protocol !== initialUrl.protocol || nextUrl.origin !== initialUrl.origin) {
      throw new ProviderRequestError(
        `Blocked cross-origin redirect from ${initialUrl.hostname}`,
        response.status
      );
    }
    url = nextUrl;
  }
};

const parseRetryAfter = (header: string | null): number | undefined => {
  const value = header?.trim();
  if (!value) {
    return;
  }
  const delay = /^\d+$/.test(value) ? Number(value) * 1000 : Date.parse(value) - Date.now();
  return Number.isSafeInteger(delay) ? Math.max(0, delay) : undefined;
};

export const fetchBody = async <T>(
  url: string,
  readBody: (response: Response) => Promise<T>,
  bodyFormat: 'JSON' | 'text',
  options?: FetchOptions
): Promise<T> => {
  const initialUrl = new URL(url);
  const { hostname } = initialUrl;
  const { sameOriginRedirects, ...fetchOptions } = options ?? {};
  const deadline = AbortSignal.timeout(requestTimeoutMs);
  const signal = options?.signal ? AbortSignal.any([options.signal, deadline]) : deadline;

  try {
    if (hostname === 'www.metal-archives.com' || hostname === 'metal-archives.com') {
      await waitForMetalArchivesRequestSlot();
    }
    const requestOptions = { ...fetchOptions, signal };
    if (hostname === 'www.metal-archives.com' || hostname === 'metal-archives.com') {
      const headers = new Headers(requestOptions.headers);
      if (!headers.has('user-agent')) {
        headers.set('user-agent', 'MetalMiner/3.0.2 (+https://www.npmjs.com/package/metalminer)');
      }
      if (!headers.has('accept')) {
        headers.set('accept', bodyFormat === 'JSON' ? 'application/json' : 'text/html, */*;q=0.8');
      }
      requestOptions.headers = headers;
    }
    const request = sameOriginRedirects
      ? fetchSameOrigin(initialUrl, requestOptions)
      : fetch(url, requestOptions);
    const response = await request.catch((error: unknown) => {
      if (error instanceof ProviderRequestError) {
        throw error;
      }
      throw new ProviderRequestError(`Request to ${hostname} failed`);
    });
    if (!response.ok) {
      const body: unknown = await response.json().catch(() => undefined);
      const reason = getApiErrorReason(hostname, body);
      const status = `${hostname} returned HTTP ${response.status}`;
      throw new ProviderRequestError(
        reason ? `${status} (${reason})` : status,
        response.status,
        parseRetryAfter(response.headers.get('retry-after'))
      );
    }
    return await readBody(response).catch(() => {
      throw new ProviderRequestError(
        bodyFormat === 'JSON'
          ? `${hostname} returned invalid JSON`
          : `Could not read the response from ${hostname}`
      );
    });
  } catch (error: unknown) {
    if (deadline.aborted) {
      throw new ProviderRequestError(
        `Request to ${hostname} timed out after ${requestTimeoutMs / 1000} seconds`
      );
    }
    if (signal.aborted) {
      throw new ProviderRequestError(`Request to ${hostname} was cancelled`);
    }
    throw error;
  }
};

const googleErrorReasons = new Map([
  ['SERVICE_DISABLED', 'YouTube Data API is disabled for this Google Cloud project'],
  ['accessNotConfigured', 'Google Cloud project cannot access YouTube Data API'],
  ['API_KEY_INVALID', 'Google API key is invalid'],
  ['keyInvalid', 'Google API key is invalid'],
  ['API_KEY_SERVICE_BLOCKED', 'Google API key is restricted from calling YouTube Data API'],
  ['API_KEY_IP_ADDRESS_BLOCKED', 'Google API key does not allow this IP address'],
  ['API_KEY_HTTP_REFERRER_BLOCKED', 'Google API key does not allow this HTTP referrer'],
  ['ipRefererBlocked', 'Google API key does not allow this IP address or referrer'],
  ['quotaExceeded', 'YouTube Data API quota exceeded'],
  ['dailyLimitExceeded', 'YouTube Data API daily limit exceeded'],
  ['rateLimitExceeded', 'YouTube Data API rate limit exceeded'],
]);

const lastfmErrorReasons = new Map<number, string>([
  [4, 'Last.fm API error 4: authentication failed'],
  [10, 'Last.fm API error 10: invalid API key'],
  [26, 'Last.fm API error 26: suspended API key'],
  [29, 'Last.fm API error 29: rate limit exceeded'],
]);

const getApiErrorReason = (hostname: string, payload: unknown): string | undefined => {
  if (!payload || typeof payload !== 'object' || !('error' in payload)) {
    return;
  }

  const { error } = payload;
  if (hostname === 'ws.audioscrobbler.com' && typeof error === 'number') {
    return lastfmErrorReasons.get(error);
  }
  if (hostname !== 'youtube.googleapis.com' || !error || typeof error !== 'object') {
    return;
  }

  const { details, errors } = error as { details?: unknown; errors?: unknown };
  for (const entries of [details, errors]) {
    if (!Array.isArray(entries)) {
      continue;
    }
    for (const entry of entries) {
      if (entry && typeof entry.reason === 'string') {
        const reason = googleErrorReasons.get(entry.reason);
        if (reason) {
          return reason;
        }
      }
    }
  }
};
