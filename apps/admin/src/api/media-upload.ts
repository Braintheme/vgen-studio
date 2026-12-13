import {
  MAX_UPLOAD_BATCH_BYTES,
  MAX_UPLOAD_FILES_PER_REQUEST,
  MediaAssetDtoSchema,
  UploadDtoSchema,
  type MediaAssetDto,
  type UploadDto,
} from '@vgen/shared';
import { z } from 'zod';
import { UPLOAD_TIMEOUT_MS } from './config';
import { ApiRequestError } from './errors';
import { deleteResource, getJson, postJson, putBinary, type RequestOptions } from './http';

export interface UploadOptions extends RequestOptions {
  /** Upload progress in the 0..1 range (bytes sent; it stays at 1 while the server processes). */
  readonly onProgress?: (fraction: number) => void;
}

/** Timing of uploads in parts; tests pass shorter ones. */
export interface UploadTiming {
  /** Waits before the 2nd, 3rd, ... attempt of a request that failed on the way. */
  readonly retryDelaysMs: readonly number[];
  /** How often the status is read while the server processes a file. */
  readonly pollMs: number;
}

export const DEFAULT_UPLOAD_TIMING: UploadTiming = {
  retryDelaysMs: [1000, 2000, 4000, 8000],
  pollMs: 1000,
};

/** One part is at most 8 MB: on a slow mobile link that still fits in this time. */
const PART_TIMEOUT_MS = 3 * 60_000;

/** Multipart field name expected by `POST /media`. */
const UPLOAD_FIELD = 'files';

const VIDEO_NAME = /\.(mp4|mov|m4v)$/i;

/**
 * Goes in parts (`/media/uploads`) instead of a `POST /media` batch: large files (a proxy such
 * as Cloudflare takes at most 100 MB a request) and every video (its processing can take longer
 * than the ~100 s a proxy waits for an answer; in parts it runs in the background).
 */
export const goesInParts = (file: File): boolean =>
  file.size > MAX_UPLOAD_BATCH_BYTES || file.type.startsWith('video/') || VIDEO_NAME.test(file.name);

/** One request plan step: indexes of the files it sends. */
export interface UploadStep {
  readonly mode: 'batch' | 'parts';
  readonly indexes: readonly number[];
}

/**
 * Splits a selection into steps, in file order: small files in batches limited by count and by
 * total size, the rest one by one in parts.
 */
export const planUploads = (files: readonly File[]): UploadStep[] => {
  const steps: UploadStep[] = [];
  let batch: number[] = [];
  let batchBytes = 0;
  const flush = (): void => {
    if (batch.length > 0) steps.push({ mode: 'batch', indexes: batch });
    batch = [];
    batchBytes = 0;
  };
  files.forEach((file, index) => {
    if (goesInParts(file)) {
      flush();
      steps.push({ mode: 'parts', indexes: [index] });
      return;
    }
    if (batch.length >= MAX_UPLOAD_FILES_PER_REQUEST || batchBytes + file.size > MAX_UPLOAD_BATCH_BYTES) {
      flush();
    }
    batch.push(index);
    batchBytes += file.size;
  });
  flush();
  return steps;
};

const wait = (ms: number, signal: AbortSignal | undefined): Promise<void> =>
  new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new ApiRequestError('CANCELLED', 'Request cancelled'));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(new ApiRequestError('CANCELLED', 'Request cancelled'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });

/** A failure on the way (no answer, a timeout, the server or the proxy down): worth another try. */
const isRetryable = (error: unknown): boolean =>
  error instanceof ApiRequestError &&
  !error.isCancelled &&
  (error.code === 'NETWORK' || error.status === null || error.status >= 500 || error.status === 429);

const withRetry = async <T>(
  request: () => Promise<T>,
  timing: UploadTiming,
  signal: AbortSignal | undefined,
): Promise<T> => {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await request();
    } catch (error) {
      const delay = timing.retryDelaysMs[attempt];
      if (delay === undefined || !isRetryable(error)) throw error;
      await wait(delay, signal);
    }
  }
};

/** One `POST /media` request; not repeated on failure (the server may have stored the files). */
const uploadBatch = (
  files: readonly File[],
  signal: AbortSignal | undefined,
  onLoaded: (bytes: number) => void,
): Promise<MediaAssetDto[]> => {
  const form = new FormData();
  files.forEach((file) => {
    form.append(UPLOAD_FIELD, file);
  });
  return postJson(z.array(MediaAssetDtoSchema), '/media', form, {
    signal,
    timeout: UPLOAD_TIMEOUT_MS,
    onUploadProgress: (event) => {
      onLoaded(event.loaded);
    },
  });
};

/**
 * One file in parts: start, send each part (a part that fails on the way is sent again), complete,
 * then read the status until the server has processed the file.
 */
const uploadInParts = async (
  file: File,
  signal: AbortSignal | undefined,
  timing: UploadTiming,
  onLoaded: (bytes: number) => void,
): Promise<MediaAssetDto> => {
  const started = await withRetry(
    () =>
      postJson(
        UploadDtoSchema,
        '/media/uploads',
        { fileName: file.name, size: file.size, mime: file.type },
        { signal },
      ),
    timing,
    signal,
  );
  const base = `/media/uploads/${started.id}`;
  let state: UploadDto;
  try {
    for (let index = 0; index < started.parts; index += 1) {
      const start = index * started.partSize;
      const part = file.slice(start, Math.min(file.size, start + started.partSize));
      await withRetry(
        () =>
          putBinary(`${base}/parts/${String(index)}`, part, {
            signal,
            timeout: PART_TIMEOUT_MS,
            onUploadProgress: (event) => {
              onLoaded(start + Math.min(event.loaded, part.size));
            },
          }),
        timing,
        signal,
      );
      onLoaded(start + part.size);
    }
    state = await withRetry(
      () => postJson(UploadDtoSchema, `${base}/complete`, undefined, { signal }),
      timing,
      signal,
    );
  } catch (error) {
    // Frees the parts on the server; an upload left behind is removed after a day anyway.
    void deleteResource(base).catch(() => undefined);
    throw error;
  }
  while (state.status === 'processing') {
    await wait(timing.pollMs, signal);
    state = await withRetry(() => getJson(UploadDtoSchema, base, { signal }), timing, signal);
  }
  if (state.status !== 'done' || !state.asset) {
    throw new ApiRequestError('UNKNOWN', state.error ?? `Could not upload "${file.name}"`);
  }
  return state.asset;
};

/**
 * Uploads any number of files (see `planUploads`), one step after another; progress covers all
 * of them (by bytes) and the assets come back in file order.
 */
export const uploadFiles = async (
  files: readonly File[],
  options: UploadOptions = {},
  timing: UploadTiming = DEFAULT_UPLOAD_TIMING,
): Promise<MediaAssetDto[]> => {
  const totalBytes = files.reduce((sum, file) => sum + file.size, 0) || 1;
  const assets: MediaAssetDto[] = [];
  let doneBytes = 0;
  for (const step of planUploads(files)) {
    const stepFiles = step.indexes.map((index) => files[index]).filter((file): file is File => !!file);
    const stepBytes = stepFiles.reduce((sum, file) => sum + file.size, 0);
    const onLoaded = (bytes: number): void => {
      options.onProgress?.(Math.min(1, (doneBytes + Math.min(bytes, stepBytes)) / totalBytes));
    };
    const [first] = stepFiles;
    if (step.mode === 'parts' && first) {
      assets.push(await uploadInParts(first, options.signal, timing, onLoaded));
    } else {
      assets.push(...(await uploadBatch(stepFiles, options.signal, onLoaded)));
    }
    doneBytes += stepBytes;
    onLoaded(0);
  }
  return assets;
};
