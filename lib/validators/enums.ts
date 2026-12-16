import { z } from 'zod';
import {
  ALERT_CHANNELS,
  ALERT_TYPES,
  DELIVERY_PROVIDERS,
  DELIVERY_STATUSES,
  DELIVERY_VEHICLE_TYPES,
  HINGNA_ZONE_IDS,
  ORDER_STATUSES,
  PART_CATEGORIES,
  PART_CONDITIONS,
  PAYMENT_MODES,
  QUOTE_STATUSES,
  REQUEST_STATUSES,
  REQUEST_URGENCIES,
  STOCK_STATUSES,
  SUPPLIER_TYPES,
  USER_ROLES,
  VERIFICATION_STATUSES,
} from '../constants';

export const hingnaZoneSchema = z.enum(HINGNA_ZONE_IDS);
export const userRoleSchema = z.enum(USER_ROLES);
export const supplierTypeSchema = z.enum(SUPPLIER_TYPES);
export const verificationStatusSchema = z.enum(VERIFICATION_STATUSES);
export const partCategorySchema = z.enum(PART_CATEGORIES);
export const partConditionSchema = z.enum(PART_CONDITIONS);
export const stockStatusSchema = z.enum(STOCK_STATUSES);
export const requestUrgencySchema = z.enum(REQUEST_URGENCIES);
export const requestStatusSchema = z.enum(REQUEST_STATUSES);
export const quoteStatusSchema = z.enum(QUOTE_STATUSES);
export const orderStatusSchema = z.enum(ORDER_STATUSES);
export const paymentModeSchema = z.enum(PAYMENT_MODES);
export const deliveryProviderSchema = z.enum(DELIVERY_PROVIDERS);
export const deliveryStatusSchema = z.enum(DELIVERY_STATUSES);
export const deliveryVehicleTypeSchema = z.enum(DELIVERY_VEHICLE_TYPES);
export const alertTypeSchema = z.enum(ALERT_TYPES);
export const alertChannelSchema = z.enum(ALERT_CHANNELS);
