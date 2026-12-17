import { DashboardStack } from '@/components/layout';

const FORM_ROUTES = ['[organizationId]/receipt-settings'] as const;

/**
 * Organization tools stack — dose calculator, journal, dates, activity.
 *
 * Screens share the responsive dashboard column (centred, width-capped on
 * tablets / desktop web; data-entry forms in the narrower form column).
 */
export default function Layout() {
  return <DashboardStack formRoutes={FORM_ROUTES} />;
}
