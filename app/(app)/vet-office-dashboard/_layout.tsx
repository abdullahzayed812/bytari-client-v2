import { DashboardStack } from '@/components/layout';

const FORM_ROUTES = ['[organizationId]/broadcast'] as const;

/**
 * Veterinary Office Dashboard stack — home, products, orders, reports, conversations, broadcast.
 *
 * Screens share the responsive dashboard column (centred, width-capped on
 * tablets / desktop web; data-entry forms in the narrower form column).
 */
export default function Layout() {
  return <DashboardStack formRoutes={FORM_ROUTES} />;
}
