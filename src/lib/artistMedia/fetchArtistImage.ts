import { FetchOptions, fetchBody } from '../fetcher/fetchBody';
import { ProviderRequestError } from '../fetcher/providerRequestError';
import { ArtistMediaAsset } from '../../types/ArtistMedia';

const maximumImageBytes = 8 * 1024 * 1024;
const supportedContentTypes = new Set<ArtistMediaAsset['contentType']>([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

export const fetchArtistImage = async (
  sourceUrl: string,
  sourcePageUrl: string,
  allowedOrigin: string | readonly string[],
  allowedPathPrefix: string,
  options?: FetchOptions
): Promise<Pick<ArtistMediaAsset, 'sourceUrl' | 'sourcePageUrl' | 'bytes' | 'contentType'>> => {
  if (!URL.canParse(sourceUrl) || !URL.canParse(sourcePageUrl)) {
    throw new ProviderRequestError('Provider returned an invalid artist image URL');
  }
  const imageUrl = new URL(sourceUrl);
  const allowedOrigins = Array.isArray(allowedOrigin) ? allowedOrigin : [allowedOrigin];
  if (!allowedOrigins.includes(imageUrl.origin) || !imageUrl.pathname.startsWith(allowedPathPrefix)) {
    throw new ProviderRequestError('Provider returned an unsupported artist image URL');
  }
  const image = await fetchBody(
    imageUrl.toString(),
    async (response) => {
      const contentType = (response.headers.get('content-type') ?? '').split(';', 1)[0].trim();
      if (!supportedContentTypes.has(contentType as ArtistMediaAsset['contentType'])) {
        throw new ProviderRequestError('Provider returned an unsupported artist image type');
      }
      const contentLength = Number(response.headers.get('content-length'));
      if (Number.isFinite(contentLength) && contentLength > maximumImageBytes) {
        throw new ProviderRequestError('Provider returned an artist image larger than 8 MB');
      }
      const bytes = new Uint8Array(await response.arrayBuffer());
      if (!bytes.length || bytes.byteLength > maximumImageBytes) {
        throw new ProviderRequestError('Provider returned an invalid artist image size');
      }
      return { bytes, contentType: contentType as ArtistMediaAsset['contentType'] };
    },
    'text',
    { ...options, sameOriginRedirects: true }
  );
  return { sourceUrl: imageUrl.toString(), sourcePageUrl, ...image };
};
