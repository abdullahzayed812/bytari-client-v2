import { DashboardStack } from '@/components/layout';

const FORM_ROUTES = [
  '[organizationId]/edit',
  '[organizationId]/announcements/new',
  '[organizationId]/announcements/[announcementId]/edit',
  '[organizationId]/admins/new',
  '[organizationId]/members/broadcast',
] as const;

/**
 * Veterinary Syndicates stack — entry → syndicate home / branches / announcements / submissions.
 *
 * Screens share the responsive dashboard column (centred, width-capped on
 * tablets / desktop web; data-entry forms in the narrower form column).
 */
export default function Layout() {
  return <DashboardStack formRoutes={FORM_ROUTES} />;
}
