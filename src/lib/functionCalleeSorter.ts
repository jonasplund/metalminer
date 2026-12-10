import { FunctionCallee } from '../types/FunctionCallee';

const hasData = (data: unknown): boolean => Array.isArray(data) ? data.length > 0 : Boolean(data);

export const functionCalleeSorter = <T>(
  a: Pick<FunctionCallee<T>, 'data' | 'prio'>,
  b: Pick<FunctionCallee<T>, 'data' | 'prio'>
): number => {
  const byData = Number(hasData(b.data)) - Number(hasData(a.data));
  return byData || a.prio - b.prio;
};
