import { FunctionCallee } from '../types/FunctionCallee';
import { SongInfo } from '../types/SongInfo';
import { ConfigObject } from '../types/ConfigObject';
import { runProviders } from './runProviders';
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
  return runProviders(functions, songInfo, settings.onProviderError);
};
