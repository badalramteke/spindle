import { z } from 'zod';
import { partCategorySchema, partConditionSchema } from './enums';

export const partPayloadSchema = z.object({
  part_number: z.string().trim().optional(),
  name: z.string().trim().min(1, 'Part name is required'),
  brand: z.string().trim().optional(),
  category: partCategorySchema,
  description: z.string().trim().optional(),
  compatible_codes: z.string().trim().optional(),
  weight_kg: z.number().finite().nonnegative().default(1.0),
});

export const createInventorySchema = z
  .object({
    part_id: z.string().uuid().nullable().optional(),
    part: partPayloadSchema.optional(),
    quantity: z.number().int().nonnegative('Quantity cannot be negative'),
    minimum_quantity: z.number().int().nonnegative().optional(),
    condition: partConditionSchema,
    price: z.number().finite().nonnegative('Price cannot be negative'),
    image_url: z.string().trim().min(1).optional(),
  })
  .refine((data) => Boolean(data.part_id) || Boolean(data.part), {
    message: 'Either part_id or part details must be provided',
  });

export const bulkInventoryImportSchema = z.object({
  items: z
    .array(
      z.object({
        part_name: z.string().trim().min(1, 'Part name is required'),
        part_number: z.string().trim().optional(),
        brand: z.string().trim().optional(),
        category: partCategorySchema,
        quantity: z.number().int().nonnegative('Quantity cannot be negative'),
        price: z.number().finite().nonnegative('Price cannot be negative'),
        condition: partConditionSchema,
      })
    )
    .min(1, 'At least one inventory row is required'),
});

export const confirmInventorySchema = z.object({
  quantity: z.number().int().nonnegative('Quantity cannot be negative').optional(),
  price: z.number().finite().nonnegative('Price cannot be negative').optional(),
});

export type CreateInventoryInput = z.infer<typeof createInventorySchema>;
export type BulkInventoryImportInput = z.infer<typeof bulkInventoryImportSchema>;
export type ConfirmInventoryInput = z.infer<typeof confirmInventorySchema>;
