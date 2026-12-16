import { z } from 'zod';
import {
  deliveryProviderSchema,
  partCategorySchema,
  partConditionSchema,
  paymentModeSchema,
  requestUrgencySchema,
} from './enums';

export const createRequestSchema = z.object({
  part_id: z.string().uuid().nullable().optional(),
  search_query: z.string().trim().optional(),
  category: partCategorySchema.optional(),
  description: z.string().trim().min(3, 'Please describe the part or specs needed'),
  machine_name: z.string().trim().optional(),
  quantity: z.number().int().positive('Requested quantity must be greater than 0'),
  urgency: requestUrgencySchema,
  required_by: z.string().datetime({ offset: true }).optional(),
  image_url: z.string().trim().min(1).optional(),
});

export const createQuoteSchema = z.object({
  inventory_id: z.string().uuid().nullable().optional(),
  quantity: z.number().int().positive('Confirmed quantity must be greater than 0'),
  price: z.number().finite().nonnegative('Unit price cannot be negative'),
  condition: partConditionSchema,
  estimated_delivery_time: z.number().int().positive('ETA in minutes must be positive'),
  delivery_fee: z.number().finite().nonnegative().optional(),
  notes: z.string().trim().optional(),
  photo_url: z.string().trim().min(1).optional(),
});

export const createOrderSchema = z.object({
  request_id: z.string().uuid(),
  quote_id: z.string().uuid(),
  payment_mode: paymentModeSchema,
});

export const confirmReceiptSchema = z.object({
  handover_otp: z.string().regex(/^\d{4}$/, 'Handover OTP must be a 4-digit code'),
});

export const createRatingSchema = z.object({
  stars: z.number().int().min(1).max(5),
  tags: z.array(z.string().trim().min(1)).optional(),
  comment: z.string().trim().optional(),
});

export const createDeliverySchema = z.object({
  order_id: z.string().uuid(),
  provider: deliveryProviderSchema,
});

export const updateDeliveryStatusSchema = z.object({
  status: z.enum(['driver_assigned', 'picked_up', 'in_transit', 'delivered']),
  driver_name: z.string().trim().optional(),
  driver_phone: z.string().trim().optional(),
  vehicle_number: z.string().trim().optional(),
  proof_image_url: z.string().trim().min(1).optional(),
});

export type CreateRequestInput = z.infer<typeof createRequestSchema>;
export type CreateQuoteInput = z.infer<typeof createQuoteSchema>;
export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type ConfirmReceiptInput = z.infer<typeof confirmReceiptSchema>;
export type CreateRatingInput = z.infer<typeof createRatingSchema>;
export type CreateDeliveryInput = z.infer<typeof createDeliverySchema>;
export type UpdateDeliveryStatusInput = z.infer<typeof updateDeliveryStatusSchema>;
