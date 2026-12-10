import type { ClinicDashboardPermissions } from '@/features/clinicDashboard/types';

import type { ClinicClientSectionKey, ClinicRecordSection } from './types';
import { CLINIC_RECORD_SECTIONS } from './types';

export function isRecordSection(key: ClinicClientSectionKey): key is ClinicRecordSection {
  return (CLINIC_RECORD_SECTIONS as readonly string[]).includes(key);
}

/**
 * Client-side mirror of the server's per-section rules (UI only — the server
 * re-checks every call): read = `clinic.medical.read` (+ notes permission for
 * the private notes); writes = create / update / delete + the section's extra
 * permission (treatments+rx, vaccinations+reminders, lab request, notes).
 */
export function recordAccess(
  p: Partial<ClinicDashboardPermissions> | undefined,
  section: ClinicRecordSection,
) {
  const extra =
    section === 'treat' || section === 'rx'
      ? p?.canManageClientTreatments
      : section === 'vacc' || section === 'remind'
        ? p?.canManageClientVaccinations
        : section === 'lab'
          ? p?.canRequestClientLabs
          : section === 'notes'
            ? p?.canViewClientNotes
            : true;
  const read =
    Boolean(p?.canViewClientRecords) && (section !== 'notes' || Boolean(p?.canViewClientNotes));
  return {
    read,
    create: read && Boolean(p?.canCreateClientRecords) && Boolean(extra),
    update: read && Boolean(p?.canUpdateClientRecords) && Boolean(extra),
    remove: read && Boolean(p?.canDeleteClientRecords) && Boolean(extra),
  };
}
