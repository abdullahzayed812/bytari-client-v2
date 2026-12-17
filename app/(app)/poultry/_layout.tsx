import { DashboardStack } from '@/components/layout';

const FORM_ROUTES = [
  'create',
  'trader-register',
  'market/create',
  'egg-market/create',
  'hatchery-market/create',
  'exchange-rates/entry',
  'egg-exchange-rates/entry',
  '[organizationId]/settings',
  '[organizationId]/subscription-renewal',
] as const;

/**
 * Poultry Farms stack — landing → farm details → management sub-pages.
 *
 * Screens share the responsive dashboard column (centred, width-capped on
 * tablets / desktop web; data-entry forms in the narrower form column).
 */
export default function Layout() {
  return <DashboardStack formRoutes={FORM_ROUTES} />;
}
