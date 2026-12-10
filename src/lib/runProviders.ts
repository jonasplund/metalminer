import { ConfigObject } from '../types/ConfigObject';
import { FunctionCallee } from '../types/FunctionCallee';
import { SongInfo } from '../types/SongInfo';
import { ProviderRequestError } from './fetcher/providerRequestError';
import { functionCalleeSorter } from './functionCalleeSorter';

export const runProviders = async <T>(
  providers: FunctionCallee<T>[],
  songInfo: SongInfo,
  onProviderError?: ConfigObject['onProviderError']
): Promise<{ name: string; data: T | undefined }[]> => {
  const enabled = providers.filter((provider) => provider.enabled);
  const results = await Promise.allSettled(
    enabled.map(async (provider) => ({ ...provider, data: await provider.func(songInfo) }))
  );
  const successful: { name: string; prio: number; data: T | undefined }[] = [];

  results.forEach((result, index) => {
    if (result.status === 'fulfilled') {
      successful.push(result.value);
    } else if (onProviderError) {
      const error: unknown = result.reason;
      const failure = {
        provider: enabled[index].name,
        message: error instanceof ProviderRequestError ? error.message : 'Provider lookup failed',
      };
      void Promise.resolve().then(() => onProviderError(failure)).catch(() => undefined);
    }
  });

  successful.sort(functionCalleeSorter);
  return successful.map(({ name, data }) => ({ name, data }));
};
