import { FunctionCallee } from '../types/FunctionCallee';

export const functionCalleeSorter = <T>(
  a: Pick<FunctionCallee<T>, 'data' | 'prio'>,
  b: Pick<FunctionCallee<T>, 'data' | 'prio'>
): number => {
  if (a.data && !b.data) {
    return 1;
  }
  if (!a.data && b.data) {
    return -1;
  }
  return a.prio - b.prio;
};
