import type { ProductEntity } from '@vgen/db';
import { describe, expect, it, vi } from 'vitest';
import { NotFoundError } from '../common/errors.js';
import type { ProductsRepository } from './products.repository.js';
import { ProductsService } from './products.service.js';

const tracker = (): ProductEntity => ({
  id: 'p1',
  name: 'Habit Tracker',
  price: '$9.50',
  url: 'https://example.com/tracker',
  notes: 'Tiny versions',
  createdAt: new Date('2026-12-14T10:00:00Z'),
  updatedAt: new Date('2026-12-14T10:00:00Z'),
});

const setup = () => {
  const repository = {
    findById: vi.fn((id: string) => Promise.resolve(id === 'p1' ? tracker() : null)),
    save: vi.fn((product: Partial<ProductEntity>) => Promise.resolve(Object.assign(tracker(), product))),
    delete: vi.fn((id: string) => Promise.resolve(id === 'p1')),
  };
  return { repository, service: new ProductsService(repository as unknown as ProductsRepository) };
};

describe('ProductsService', () => {
  it('changes only what was sent', async () => {
    const { service, repository } = setup();
    expect(await service.update('p1', { price: '$8' })).toMatchObject({
      name: 'Habit Tracker',
      price: '$8',
      notes: 'Tiny versions',
    });
    expect(repository.save).toHaveBeenCalledOnce();
  });

  it('reports a product that does not exist', async () => {
    const { service } = setup();
    await expect(service.get('x')).rejects.toBeInstanceOf(NotFoundError);
    await expect(service.update('x', { name: 'A' })).rejects.toBeInstanceOf(NotFoundError);
    await expect(service.remove('x')).rejects.toBeInstanceOf(NotFoundError);
  });
});
