import type { UserRole } from '@/lib/constants';

export const SIGNUP_ROLES = [
  'factory_maintenance',
  'factory_procurement',
  'dealer',
  'workshop',
] as const;

export type SignupRole = (typeof SIGNUP_ROLES)[number];

export const ROLE_LABELS: Readonly<Record<UserRole, string>> = {
  factory_maintenance: 'Factory Maintenance',
  factory_procurement: 'Factory Procurement',
  dealer: 'Spare-Part Dealer',
  workshop: 'Repair Workshop',
  admin: 'Platform Admin',
};

export function isFactoryRole(role: UserRole): boolean {
  return role === 'factory_maintenance' || role === 'factory_procurement';
}

export function isSupplierRole(role: UserRole): boolean {
  return role === 'dealer' || role === 'workshop';
}

export function getRoleHomeRoute(role: UserRole): '/factory' | '/supplier' | '/admin' {
  if (role === 'admin') return '/admin';
  if (isSupplierRole(role)) return '/supplier';
  return '/factory';
}
