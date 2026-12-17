import { DashboardStack } from '@/components/layout';

/** Data-entry / reading routes shown in the narrower form column on wide screens. */
const FORM_ROUTES = ['new', '[courseId]/edit', '[courseId]/register'] as const;

/** Veterinarian Courses & Seminars stack — list → details / register / my courses / create. */
export default function VetCoursesLayout() {
  return <DashboardStack formRoutes={FORM_ROUTES} />;
}
