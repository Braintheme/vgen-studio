import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import {
  CreateProductRequestSchema,
  ProductDtoSchema,
  UpdateProductRequestSchema,
  type ProductDto,
} from '@vgen/shared';
import { z } from 'zod';
import { ProductsService } from './products.service.js';

/** What the owner sells: marketing videos are made for these. */
@ApiTags('products')
@Controller('products')
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  /** Every product, by name. */
  @Get()
  @ApiOkResponse({ standardSchema: z.array(ProductDtoSchema) })
  list(): Promise<ProductDto[]> {
    return this.products.list();
  }

  @Post()
  @ApiCreatedResponse({ standardSchema: ProductDtoSchema })
  create(
    @Body({ schema: CreateProductRequestSchema }) body: z.output<typeof CreateProductRequestSchema>,
  ): Promise<ProductDto> {
    return this.products.create(body);
  }

  @Get(':id')
  @ApiOkResponse({ standardSchema: ProductDtoSchema })
  get(@Param('id', ParseUUIDPipe) id: string): Promise<ProductDto> {
    return this.products.get(id);
  }

  @Patch(':id')
  @ApiOkResponse({ standardSchema: ProductDtoSchema })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: UpdateProductRequestSchema }) body: z.output<typeof UpdateProductRequestSchema>,
  ): Promise<ProductDto> {
    return this.products.update(id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    await this.products.remove(id);
  }
}
