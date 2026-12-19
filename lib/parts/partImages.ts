import type { PartCategory } from '@/lib/constants';

export const CATEGORY_PART_IMAGES: Readonly<Record<PartCategory, string>> = {
  Bearings: '/images/parts/bearings.jpg',
  Belts: '/images/parts/belts.jpg',
  Sensors: '/images/parts/sensors.jpg',
  Valves: '/images/parts/valves.jpg',
  Hydraulics: '/images/parts/hydraulics.jpg',
  Motors: '/images/parts/motors.jpg',
  Fasteners: '/images/parts/fasteners.jpg',
  Electricals: '/images/parts/electricals.jpg',
  Other: '/images/parts/bearings.jpg',
};

export function getCategoryPartImage(category?: PartCategory | null): string {
  if (!category) return CATEGORY_PART_IMAGES.Bearings;
  return CATEGORY_PART_IMAGES[category] ?? CATEGORY_PART_IMAGES.Bearings;
}
