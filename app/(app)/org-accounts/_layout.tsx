import { DashboardStack } from '@/components/layout';

/**
 * Client accounts (debt ledger) stack.
 *
 * Screens share the responsive dashboard column (centred, width-capped on
 * tablets / desktop web; data-entry forms in the narrower form column).
 */
export default function Layout() {
  return <DashboardStack />;
}
