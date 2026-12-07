import { createWriteStream } from 'node:fs';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { ReadableStream as WebReadableStream } from 'node:stream/web';
import { UpstreamFailedError, ValidationFailedError } from '../common/errors.js';

const DOWNLOAD_TIMEOUT_MS = 180_000;

/**
 * Saves a stock file to `target`, within `maxBytes` (also when the size was not announced).
 * `label` names the service in errors.
 */
export const downloadStockFile = async (
  url: URL,
  target: string,
  options: { readonly maxBytes: number; readonly label: string },
): Promise<void> => {
  let response: Response;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS) });
  } catch {
    throw new UpstreamFailedError(`Could not get the file from ${options.label}`);
  }
  if (!response.ok || !response.body) {
    throw new UpstreamFailedError(
      `Could not get the file from ${options.label} (${String(response.status)})`,
    );
  }
  const tooLarge = (): ValidationFailedError =>
    new ValidationFailedError(`The file is larger than ${String(Math.round(options.maxBytes / 1048576))} MB`);
  if (Number(response.headers.get('content-length') ?? 0) > options.maxBytes) {
    await response.body.cancel();
    throw tooLarge();
  }
  const stream = Readable.fromWeb(response.body as WebReadableStream<Uint8Array>);
  let received = 0;
  stream.on('data', (chunk: Buffer) => {
    received += chunk.length;
    if (received > options.maxBytes) stream.destroy(tooLarge());
  });
  await pipeline(stream, createWriteStream(target));
};
