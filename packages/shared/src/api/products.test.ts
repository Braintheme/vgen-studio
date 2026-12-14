import { describe, expect, it } from 'vitest';
import { CreateProductRequestSchema, UpdateProductRequestSchema } from './products.js';

describe('product requests', () => {
  it('needs only a name', () => {
    expect(CreateProductRequestSchema.parse({ name: ' Habit Tracker ' })).toEqual({
      name: 'Habit Tracker',
      price: '',
      url: '',
      notes: '',
    });
    expect(CreateProductRequestSchema.safeParse({ name: '  ' }).success).toBe(false);
  });

  it('takes web links only', () => {
    const valid = (url: string) => CreateProductRequestSchema.safeParse({ name: 'A', url }).success;
    expect(valid('https://example.com/product/a/')).toBe(true);
    expect(valid('javascript:alert(1)')).toBe(false);
    expect(valid('example.com')).toBe(false);
    expect(CreateProductRequestSchema.parse({ name: 'A', url: ' https://example.com/a ' }).url).toBe(
      'https://example.com/a',
    );
  });

  it('refuses an empty update and leaves out what was not sent', () => {
    expect(UpdateProductRequestSchema.safeParse({}).success).toBe(false);
    expect(UpdateProductRequestSchema.parse({ price: '' })).toEqual({ price: '' });
  });
});
