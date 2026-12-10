export const fetchString = async (url: string, options?: RequestInit): Promise<string> => {
  const response = await fetch(url, options);
  return response.text();
};
