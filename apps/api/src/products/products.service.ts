import { Injectable } from '@nestjs/common';
import type { ProductEntity } from '@vgen/db';
import type { CreateProductRequest, ProductDto, UpdateProductRequest } from '@vgen/shared';
import { NotFoundError } from '../common/errors.js';
import { ProductsRepository } from './products.repository.js';

const toDto = (product: ProductEntity): ProductDto => ({
  id: product.id,
  name: product.name,
  price: product.price,
  url: product.url,
  notes: product.notes,
  createdAt: product.createdAt.toISOString(),
  updatedAt: product.updatedAt.toISOString(),
});

/** The owner's products, offered by the templates that make videos for them (`productField`). */
@Injectable()
export class ProductsService {
  constructor(private readonly repository: ProductsRepository) {}

  async list(): Promise<ProductDto[]> {
    return (await this.repository.list()).map(toDto);
  }

  async get(id: string): Promise<ProductDto> {
    return toDto(await this.find(id));
  }

  async create(request: CreateProductRequest): Promise<ProductDto> {
    return toDto(await this.repository.save(request));
  }

  async update(id: string, request: UpdateProductRequest): Promise<ProductDto> {
    const product = await this.find(id);
    return toDto(await this.repository.save(Object.assign(product, request)));
  }

  /** Videos made for it keep its id; the editor then shows no product. */
  async remove(id: string): Promise<void> {
    if (!(await this.repository.delete(id))) throw new NotFoundError('Product', id);
  }

  private async find(id: string): Promise<ProductEntity> {
    const product = await this.repository.findById(id);
    if (!product) throw new NotFoundError('Product', id);
    return product;
  }
}
