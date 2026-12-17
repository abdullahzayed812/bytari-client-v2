import { DashboardStack } from '@/components/layout';

const FORM_ROUTES = [
  'sheep/create',
  'cattle/create',
  'sheep/[organizationId]/batches/create',
  'cattle/[organizationId]/batches/create',
  'sheep/[organizationId]/batches/[batchId]/edit',
  'cattle/[organizationId]/batches/[batchId]/edit',
] as const;

/**
 * Sheep / cattle farms stack — landing → farm → batches / sections.
 *
 * Screens share the responsive dashboard column (centred, width-capped on
 * tablets / desktop web; data-entry forms in the narrower form column).
 */
export default function Layout() {
  return <DashboardStack formRoutes={FORM_ROUTES} />;
}
