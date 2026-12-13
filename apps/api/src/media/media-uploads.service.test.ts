import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import type { MediaAssetDto } from '@vgen/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AppError,
  ConflictError,
  NotFoundError,
  UnsupportedMediaError,
  ValidationFailedError,
} from '../common/errors.js';
import { MediaUploadsService } from './media-uploads.service.js';
import type { IncomingFile } from './media-ingest.service.js';
import type { MediaService } from './media.service.js';

const PART = 4;
const HOUR = 60 * 60 * 1000;

let root: string;
let received: string[];
let media: { upload: ReturnType<typeof vi.fn>; get: ReturnType<typeof vi.fn> };

const service = (): MediaUploadsService =>
  new MediaUploadsService(media as unknown as MediaService, { root, partSize: PART, maxBytes: 100 });

const body = (text: string): Readable => Readable.from([Buffer.from(text)]);

/** Sends `text` in parts of `PART` bytes. */
const sendAll = async (uploads: MediaUploadsService, id: string, text: string): Promise<void> => {
  for (let index = 0; index * PART < text.length; index += 1) {
    const part = text.slice(index * PART, (index + 1) * PART);
    await uploads.putPart(id, index, body(part), part.length);
  }
};

const settled = async (uploads: MediaUploadsService, id: string) => {
  await vi.waitFor(async () => {
    expect((await uploads.get(id)).status).not.toBe('processing');
  });
  return uploads.get(id);
};

beforeEach(async () => {
  root = await mkdtemp(path.join(os.tmpdir(), 'vgen-upload-parts-test-'));
  received = [];
  media = {
    // Reads the assembled file like the real ingest does (which then removes it).
    upload: vi.fn(async (files: IncomingFile[]) => {
      for (const file of files) received.push(await readFile(file.path, 'utf8'));
      return [{ id: 'asset-1' }];
    }),
    get: vi.fn((id: string) => Promise.resolve({ id } as MediaAssetDto)),
  };
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

describe('MediaUploadsService', () => {
  it('splits the file into parts of the configured size', async () => {
    const upload = await service().create({ fileName: 'clip.mov', size: 10, mime: 'video/quicktime' });
    expect(upload).toMatchObject({ status: 'receiving', partSize: PART, parts: 3, receivedParts: [] });
  });

  it('refuses a file over the size limit', async () => {
    await expect(service().create({ fileName: 'big.mov', size: 101, mime: '' })).rejects.toMatchObject({
      code: 'PAYLOAD_TOO_LARGE',
      status: 413,
    });
  });

  it('assembles the parts in order and processes the file in the background', async () => {
    const uploads = service();
    const { id } = await uploads.create({ fileName: 'clip.mov', size: 10, mime: 'video/quicktime' });
    // Parts may arrive in any order.
    await uploads.putPart(id, 2, body('ij'), 2);
    await uploads.putPart(id, 0, body('abcd'), 4);
    await uploads.putPart(id, 1, body('efgh'), 4);
    expect((await uploads.get(id)).receivedParts).toEqual([0, 1, 2]);

    const started = await uploads.complete(id);
    expect(started.status).toBe('processing');
    const done = await settled(uploads, id);
    expect(done).toMatchObject({ status: 'done', asset: { id: 'asset-1' }, error: null });
    expect(received).toEqual(['abcdefghij']);
    expect(media.upload).toHaveBeenCalledWith([
      expect.objectContaining({ originalName: 'clip.mov', mime: 'video/quicktime', size: 10 }),
    ]);
    // Only the status is left.
    expect(await readdir(path.join(root, id))).toEqual(['meta.json']);
  });

  it('replaces a part sent again', async () => {
    const uploads = service();
    const { id } = await uploads.create({ fileName: 'a.jpg', size: 6, mime: '' });
    await uploads.putPart(id, 0, body('xxxx'), 4);
    await uploads.putPart(id, 0, body('abcd'), 4);
    await uploads.putPart(id, 1, body('ef'), 2);
    await uploads.complete(id);
    await settled(uploads, id);
    expect(received).toEqual(['abcdef']);
  });

  it('refuses a part of the wrong length, declared or sent, and keeps nothing of it', async () => {
    const uploads = service();
    const { id } = await uploads.create({ fileName: 'a.jpg', size: 6, mime: '' });
    await expect(uploads.putPart(id, 0, body('abc'), 3)).rejects.toBeInstanceOf(ValidationFailedError);
    await expect(uploads.putPart(id, 0, body('abc'), null)).rejects.toBeInstanceOf(ValidationFailedError);
    await expect(uploads.putPart(id, 0, body('abcdef'), null)).rejects.toBeInstanceOf(ValidationFailedError);
    await expect(uploads.putPart(id, 2, body('ab'), 2)).rejects.toBeInstanceOf(ValidationFailedError);
    expect(await readdir(path.join(root, id))).toEqual(['meta.json']);
  });

  it('does not complete while parts are missing', async () => {
    const uploads = service();
    const { id } = await uploads.create({ fileName: 'a.jpg', size: 6, mime: '' });
    await uploads.putPart(id, 1, body('ef'), 2);
    await expect(uploads.complete(id)).rejects.toThrow(/misses parts 0/);
    expect((await uploads.get(id)).status).toBe('receiving');
  });

  it('processes once when completed twice, and takes no parts after that', async () => {
    const uploads = service();
    const { id } = await uploads.create({ fileName: 'a.jpg', size: 4, mime: '' });
    await sendAll(uploads, id, 'abcd');
    await Promise.all([uploads.complete(id), uploads.complete(id)]);
    await settled(uploads, id);
    expect((await uploads.complete(id)).status).toBe('done');
    expect(media.upload).toHaveBeenCalledTimes(1);
    await expect(uploads.putPart(id, 0, body('abcd'), 4)).rejects.toBeInstanceOf(ConflictError);
  });

  it('reports a file that cannot be processed', async () => {
    media.upload.mockRejectedValueOnce(new UnsupportedMediaError('"a.heic" is not a supported image'));
    const uploads = service();
    const { id } = await uploads.create({ fileName: 'a.heic', size: 4, mime: '' });
    await sendAll(uploads, id, 'abcd');
    await uploads.complete(id);
    expect(await settled(uploads, id)).toMatchObject({
      status: 'failed',
      asset: null,
      error: '"a.heic" is not a supported image',
    });
  });

  it('cancels an upload and forgets it', async () => {
    const uploads = service();
    const { id } = await uploads.create({ fileName: 'a.jpg', size: 4, mime: '' });
    await uploads.putPart(id, 0, body('abcd'), 4);
    await uploads.cancel(id);
    await expect(uploads.get(id)).rejects.toBeInstanceOf(NotFoundError);
  });

  it('removes abandoned uploads after a day and finished ones after an hour', async () => {
    const uploads = service();
    const fresh = await uploads.create({ fileName: 'a.jpg', size: 4, mime: '' });
    const finished = await uploads.create({ fileName: 'b.jpg', size: 4, mime: '' });
    await sendAll(uploads, finished.id, 'abcd');
    await uploads.complete(finished.id);
    await settled(uploads, finished.id);

    expect(await uploads.cleanup(Date.now() + 2 * HOUR)).toBe(1);
    expect((await uploads.get(fresh.id)).status).toBe('receiving');
    await expect(uploads.get(finished.id)).rejects.toBeInstanceOf(NotFoundError);

    expect(await uploads.cleanup(Date.now() + 25 * HOUR)).toBe(1);
    await expect(uploads.get(fresh.id)).rejects.toBeInstanceOf(NotFoundError);
  });

  it('marks uploads left processing by an earlier run as failed on start', async () => {
    const { id } = await service().create({ fileName: 'a.jpg', size: 4, mime: '' });
    const metaFile = path.join(root, id, 'meta.json');
    const meta = JSON.parse(await readFile(metaFile, 'utf8')) as Record<string, unknown>;
    await writeFile(metaFile, JSON.stringify({ ...meta, status: 'processing' }));

    const restarted = service();
    await restarted.onModuleInit();
    restarted.onModuleDestroy();
    const upload = await restarted.get(id);
    expect(upload.status).toBe('failed');
    expect(upload.error).toMatch(/restarted/);
  });

  it('answers 404 for an unknown upload', async () => {
    await expect(service().get('00000000-0000-4000-8000-000000000000')).rejects.toBeInstanceOf(AppError);
  });
});
