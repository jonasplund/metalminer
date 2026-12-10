import { FunctionCallee } from '../types/FunctionCallee';
import { SongInfo } from '../types/SongInfo';
import { metalArchivesBandInfo } from './bandInfos/metalArchivesBandInfo';
import { wikipediaBandInfo } from './bandInfos/wikipediaBandInfo';
import { ConfigObject } from '../types/ConfigObject';
import { runProviders } from './runProviders';

export const getBandInfo = (settings: ConfigObject) => async (metaInfo: SongInfo) => {
  const functions: FunctionCallee<string>[] = [
    {
      name: 'Wikipedia',
      func: wikipediaBandInfo,
      prio: 1,
      enabled: settings.remotesEnabled.wikipedia,
    },
    {
      name: 'Metal Archives',
      func: metalArchivesBandInfo,
      prio: 2,
      enabled: settings.remotesEnabled.metalArchives,
    },
  ];
  return runProviders(functions, metaInfo, settings.onProviderError);
};
