import { ProviderRequestError } from './providerRequestError';

const requestTimeoutMs = 10_000;

export const fetchBody = async <T>(
  url: string,
  readBody: (response: Response) => Promise<T>,
  bodyFormat: 'JSON' | 'text',
  options?: RequestInit
): Promise<T> => {
  const { hostname } = new URL(url);
  const deadline = AbortSignal.timeout(requestTimeoutMs);
  const signal = options?.signal ? AbortSignal.any([options.signal, deadline]) : deadline;

  try {
    const response = await fetch(url, { ...options, signal }).catch(() => {
      throw new ProviderRequestError(`Request to ${hostname} failed`);
    });
    if (!response.ok) {
      const body: unknown = await response.json().catch(() => undefined);
      const reason = getApiErrorReason(hostname, body);
      const status = `${hostname} returned HTTP ${response.status}`;
      throw new ProviderRequestError(reason ? `${status} (${reason})` : status, response.status);
    }
    return await readBody(response).catch(() => {
      throw new ProviderRequestError(
        bodyFormat === 'JSON' ? `${hostname} returned invalid JSON` : `Could not read the response from ${hostname}`
      );
    });
  } catch (error: unknown) {
    if (deadline.aborted) {
      throw new ProviderRequestError(`Request to ${hostname} timed out after ${requestTimeoutMs / 1000} seconds`);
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
