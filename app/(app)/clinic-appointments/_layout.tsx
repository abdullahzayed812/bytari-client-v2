import { DashboardStack } from '@/components/layout';

/** Data-entry / reading routes shown in the narrower form column on wide screens. */
const FORM_ROUTES = ['book/[organizationId]'] as const;

/** Clinic appointments stack: list → details, plus the booking screen. */
export default function ClinicAppointmentsLayout() {
  return <DashboardStack formRoutes={FORM_ROUTES} />;
}
