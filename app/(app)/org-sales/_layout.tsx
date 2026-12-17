import { DashboardStack } from '@/components/layout';

const FORM_ROUTES = ['[organizationId]/items/new', '[organizationId]/items/edit'] as const;

/**
 * Sales & inventory stack (clinic / office dashboards).
 *
 * Screens share the responsive dashboard column (centred, width-capped on
 * tablets / desktop web; data-entry forms in the narrower form column).
 */
export default function Layout() {
  return <DashboardStack formRoutes={FORM_ROUTES} />;
}
