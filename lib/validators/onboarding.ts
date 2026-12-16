import { z } from 'zod';
import { hingnaZoneSchema, supplierTypeSchema } from './enums';

export const factoryOnboardingSchema = z.object({
  name: z.string().trim().min(2, 'Factory name must be at least 2 characters'),
  address: z.string().trim().min(4, 'MIDC plot/phase address is required'),
  zone: hingnaZoneSchema,
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
  contact_person: z.string().trim().min(2, 'Contact person name is required'),
  phone: z.string().trim().min(8, 'Valid contact phone number is required'),
  gst_number: z.string().trim().min(5).optional(),
  verification_doc_url: z.string().trim().min(1).optional(),
});

export const dealerOnboardingSchema = z.object({
  business_name: z.string().trim().min(2, 'Business name must be at least 2 characters'),
  supplier_type: supplierTypeSchema,
  address: z.string().trim().min(4, 'Shop/unit address is required'),
  zone: hingnaZoneSchema,
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
  phone: z.string().trim().min(8, 'Pickup/confirmation phone is required'),
  gst_number: z.string().trim().min(5).optional(),
  verification_doc_url: z.string().trim().min(1).optional(),
});

export const adminVerificationActionSchema = z.object({
  verification_status: z.enum(['verified', 'rejected']),
  rejection_reason: z.string().trim().min(1).optional(),
});

export type FactoryOnboardingInput = z.infer<typeof factoryOnboardingSchema>;
export type DealerOnboardingInput = z.infer<typeof dealerOnboardingSchema>;
export type AdminVerificationActionInput = z.infer<typeof adminVerificationActionSchema>;
