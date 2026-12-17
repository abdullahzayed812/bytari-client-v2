import { DashboardStack } from '@/components/layout';

const FORM_ROUTES = ['[organizationId]/purchase-new'] as const;

/**
 * Finance stack — suppliers, purchases, expenses, reports, alerts.
 *
 * Screens share the responsive dashboard column (centred, width-capped on
 * tablets / desktop web; data-entry forms in the narrower form column).
 */
export default function Layout() {
  return <DashboardStack formRoutes={FORM_ROUTES} />;
}
