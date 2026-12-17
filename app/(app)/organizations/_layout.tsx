import { DashboardStack } from '@/components/layout';

const FORM_ROUTES = [
  'create',
  'register-clinic',
  'register-office',
  '[organizationId]/edit',
  '[organizationId]/subscription-renewal',
  '[organizationId]/office-products/create',
  '[organizationId]/office-products/[productId]/edit',
  '[organizationId]/poultry/create',
  '[organizationId]/poultry/[flockId]/edit',
  '[organizationId]/store-products/create',
  '[organizationId]/store-products/[productId]/edit',
] as const;

/**
 * Organization management stack (list → detail → members / supervisors / edit, + create).
 *
 * Screens share the responsive dashboard column (centred, width-capped on
 * tablets / desktop web; data-entry forms in the narrower form column).
 */
export default function Layout() {
  return <DashboardStack formRoutes={FORM_ROUTES} />;
}
