import {
  ProductDtoSchema,
  type CreateProductRequest,
  type ProductDto,
  type UpdateProductRequest,
} from '@vgen/shared';
import { z } from 'zod';
import { deleteResource, getJson, http, postJson, type RequestOptions } from './http';

/** What the owner sells: marketing videos are made for these. */
export const productsApi = {
  list: (options: RequestOptions = {}): Promise<ProductDto[]> =>
    getJson(z.array(ProductDtoSchema), '/products', { signal: options.signal }),

  create: (request: CreateProductRequest): Promise<ProductDto> =>
    postJson(ProductDtoSchema, '/products', request),

  update: async (id: string, request: UpdateProductRequest): Promise<ProductDto> =>
    ProductDtoSchema.parse((await http.patch<unknown>(`/products/${id}`, request)).data),

  remove: (id: string): Promise<void> => deleteResource(`/products/${id}`),
};
