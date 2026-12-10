import { FunctionCallee } from '../types/FunctionCallee';
import { SongInfo } from '../types/SongInfo';
import { ConfigObject } from '../types/ConfigObject';
import { functionCalleeSorter } from './functionCalleeSorter';
import { setlistfmSetlist } from './setlists/setlistfmSetlist';

export const getSetlist = (settings: ConfigObject) => async (songInfo: SongInfo) => {
  const functions: FunctionCallee<string[]>[] = [
    {
      name: 'setlistfm',
      func: (songInfo: SongInfo) => setlistfmSetlist(songInfo, settings.setlistfm!.apiKey),
      prio: 1,
      enabled: settings.remotesEnabled.setlistfm,
    },
  ];
  const results = await Promise.allSettled(
    functions
      .filter((fn) => fn.enabled)
      .map(async (fn) => ({ ...fn, data: await fn.func(songInfo) }))
  );
  const resultValues = results
    .filter((result) => result.status === 'fulfilled')
    .map((result) => (result as PromiseFulfilledResult<FunctionCallee<string[]>>).value);
  resultValues.sort(functionCalleeSorter);
  return resultValues.map(({ name, data }) => ({ name, data }));
};
