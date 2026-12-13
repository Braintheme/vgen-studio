import { MAX_UPLOAD_BATCH_BYTES, MAX_UPLOAD_FILES_PER_REQUEST } from '@vgen/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiRequestError } from './errors';
import { planUploads, uploadFiles, type UploadTiming } from './media-upload';

const { postJson, getJson, putBinary, deleteResource } = vi.hoisted(() => ({
  postJson: vi.fn(),
  getJson: vi.fn(),
  putBinary: vi.fn(),
  deleteResource: vi.fn(),
}));
vi.mock('./http', () => ({ postJson, getJson, putBinary, deleteResource }));

const FAST: UploadTiming = { retryDelaysMs: [0, 0, 0, 0], pollMs: 0 };
const PART = 4;

const photo = (name: string, bytes = 10): File => new File(['x'.repeat(bytes)], name, { type: 'image/png' });
const video = (name: string, bytes = 10): File => new File(['v'.repeat(bytes)], name, { type: 'video/mp4' });
/** A file that claims a size without allocating it. */
const sized = (name: string, size: number): File => {
  const file = photo(name);
  Object.defineProperty(file, 'size', { value: size });
  return file;
};

const networkError = (): ApiRequestError => new ApiRequestError('NETWORK', 'Cannot reach the server.');

/** A fake server for uploads in parts: records the parts, then answers `done` after one poll. */
const fakeServer = () => {
  const parts = new Map<string, Blob[]>();
  let next = 0;
  postJson.mockImplementation((_schema: unknown, url: string, body: unknown) => {
    if (url === '/media') {
      return Promise.resolve(
        (body as FormData).getAll('files').map((entry) => ({ id: (entry as File).name })),
      );
    }
    if (url === '/media/uploads') {
      const { fileName, size } = body as { fileName: string; size: number };
      const id = `u${String((next += 1))}`;
      parts.set(id, []);
      return Promise.resolve({
        id,
        fileName,
        size,
        partSize: PART,
        parts: Math.ceil(size / PART),
        status: 'receiving',
      });
    }
    const id = url.split('/')[3] ?? '';
    return Promise.resolve({ id, status: 'processing', asset: null, error: null });
  });
  putBinary.mockImplementation((url: string, blob: Blob) => {
    const [, , , id = '', , index] = url.split('/');
    const list = parts.get(id) ?? [];
    list[Number(index)] = blob;
    parts.set(id, list);
    return Promise.resolve();
  });
  getJson.mockImplementation((_schema: unknown, url: string) => {
    const id = url.split('/')[3] ?? '';
    return Promise.resolve({ id, status: 'done', asset: { id: `asset-${id}` }, error: null });
  });
  return {
    text: async (id: string): Promise<string> => await new Blob(parts.get(id)).text(),
  };
};

beforeEach(() => {
  postJson.mockReset();
  getJson.mockReset();
  putBinary.mockReset();
  deleteResource.mockReset().mockResolvedValue(undefined);
});

describe('planUploads', () => {
  it('batches small photos by count and by total size, in file order', () => {
    const many = Array.from({ length: MAX_UPLOAD_FILES_PER_REQUEST + 2 }, (_, index) =>
      photo(`p${String(index)}.png`),
    );
    expect(planUploads(many).map((step) => step.indexes.length)).toEqual([MAX_UPLOAD_FILES_PER_REQUEST, 2]);

    const third = Math.floor(MAX_UPLOAD_BATCH_BYTES / 3) + 1;
    const big = [sized('a.png', third), sized('b.png', third), sized('c.png', third)];
    expect(planUploads(big).map((step) => step.indexes)).toEqual([[0, 1], [2]]);
  });

  it('sends videos and files over the batch size in parts, keeping the order', () => {
    const files = [
      photo('a.png'),
      video('b.mp4'),
      photo('c.png'),
      sized('d.png', MAX_UPLOAD_BATCH_BYTES + 1),
    ];
    expect(planUploads(files)).toEqual([
      { mode: 'batch', indexes: [0] },
      { mode: 'parts', indexes: [1] },
      { mode: 'batch', indexes: [2] },
      { mode: 'parts', indexes: [3] },
    ]);
    // Recognized by name when the browser gives no type (e.g. some .mov files).
    expect(planUploads([new File(['x'], 'clip.MOV')])[0]?.mode).toBe('parts');
  });
});

describe('uploadFiles', () => {
  it('sends a large selection in batches the API accepts and keeps the file order', async () => {
    fakeServer();
    const files = Array.from({ length: 13 }, (_, index) =>
      photo(`shot-${String(index).padStart(2, '0')}.png`),
    );
    const assets = await uploadFiles(files, {}, FAST);
    expect(postJson).toHaveBeenCalledTimes(Math.ceil(13 / MAX_UPLOAD_FILES_PER_REQUEST));
    expect(assets.map((asset) => asset.id)).toEqual(files.map((f) => f.name));
  });

  it('sends a video in parts and returns the processed file, in file order with the photos', async () => {
    const server = fakeServer();
    const assets = await uploadFiles([photo('a.png'), video('b.mp4', 10)], {}, FAST);
    expect(assets.map((asset) => asset.id)).toEqual(['a.png', 'asset-u1']);
    expect(putBinary).toHaveBeenCalledTimes(3);
    expect(await server.text('u1')).toBe('v'.repeat(10));
    expect(postJson).toHaveBeenCalledWith(
      expect.anything(),
      '/media/uploads/u1/complete',
      undefined,
      expect.anything(),
    );
  });

  it('sends a part again after a failure on the way, and only that part', async () => {
    const server = fakeServer();
    const send = putBinary.getMockImplementation();
    if (!send) throw new Error('no fake server');
    putBinary
      .mockImplementationOnce(send)
      .mockRejectedValueOnce(networkError())
      .mockRejectedValueOnce(networkError());
    const [asset] = await uploadFiles([video('b.mp4', 10)], {}, FAST);
    expect(asset?.id).toBe('asset-u1');
    expect(putBinary.mock.calls.map((call) => (call as [string])[0])).toEqual([
      '/media/uploads/u1/parts/0',
      '/media/uploads/u1/parts/1',
      '/media/uploads/u1/parts/1',
      '/media/uploads/u1/parts/1',
      '/media/uploads/u1/parts/2',
    ]);
    expect(await server.text('u1')).toBe('v'.repeat(10));
  });

  it('gives up after the last retry and drops the upload on the server', async () => {
    fakeServer();
    putBinary.mockRejectedValue(networkError());
    await expect(uploadFiles([video('b.mp4')], {}, FAST)).rejects.toMatchObject({ code: 'NETWORK' });
    expect(putBinary).toHaveBeenCalledTimes(FAST.retryDelaysMs.length + 1);
    expect(deleteResource).toHaveBeenCalledWith('/media/uploads/u1');
  });

  it('does not repeat a part the server refused', async () => {
    fakeServer();
    putBinary.mockRejectedValue(new ApiRequestError('VALIDATION_FAILED', 'Wrong size', 400));
    await expect(uploadFiles([video('b.mp4')], {}, FAST)).rejects.toMatchObject({
      code: 'VALIDATION_FAILED',
    });
    expect(putBinary).toHaveBeenCalledTimes(1);
  });

  it('reports why the server could not process the file', async () => {
    fakeServer();
    getJson.mockResolvedValue({
      id: 'u1',
      status: 'failed',
      asset: null,
      error: '"b.mp4" is not a supported video file',
    });
    await expect(uploadFiles([video('b.mp4')], {}, FAST)).rejects.toThrow(
      '"b.mp4" is not a supported video file',
    );
  });

  it('reports progress over all steps, growing to 1', async () => {
    fakeServer();
    const progress: number[] = [];
    await uploadFiles(
      [photo('a.png'), video('b.mp4', 10), photo('c.png')],
      { onProgress: (f) => progress.push(f) },
      FAST,
    );
    expect(progress.at(-1)).toBe(1);
    expect(progress[0]).toBeLessThan(1);
    expect([...progress].sort((a, b) => a - b)).toEqual(progress);
  });
});
