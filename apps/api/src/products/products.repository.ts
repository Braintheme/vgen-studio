import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ProductEntity } from '@vgen/db';
import { Repository } from 'typeorm';

@Injectable()
export class ProductsRepository {
  constructor(@InjectRepository(ProductEntity) private readonly repository: Repository<ProductEntity>) {}

  list(): Promise<ProductEntity[]> {
    return this.repository.find({ order: { name: 'ASC' } });
  }

  findById(id: string): Promise<ProductEntity | null> {
    return this.repository.findOneBy({ id });
  }

  save(product: Partial<ProductEntity>): Promise<ProductEntity> {
    return this.repository.save(this.repository.create(product));
  }

  async delete(id: string): Promise<boolean> {
    return ((await this.repository.delete({ id })).affected ?? 0) > 0;
  }
}
