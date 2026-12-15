/**
 * Clinic Dashboard contract — mirrors
 * `server/src/modules/veterinary-care/application/clinic-dashboard.service.ts`.
 *
 *   GET /organizations/:organizationId/clinic-dashboard/summary
 */

/**
 * The caller's effective permissions in this clinic, computed by the backend
 * from organization RBAC (role ∪ supervisor grants; OWNER / ADMIN override).
 * UI hint only — every action is re-authorized by its own route.
 */
export interface ClinicDashboardPermissions {
  canViewAnimals: boolean;
  canManageAnimalAccess: boolean;
  canViewMedicalRecords: boolean;
  canCreateMedicalRecords: boolean;
  canViewVaccinations: boolean;
  canCreateVaccinations: boolean;
  canDeleteMedicalRecords: boolean;
  canDeleteVaccinations: boolean;
  canViewAppointments: boolean;
  canManageAppointments: boolean;
  canSendBroadcast: boolean;
  canViewMembers: boolean;
  canViewSupervisors: boolean;
  canEditOrganization: boolean;
  /** Clinic Store — products (`product.read` / any product write). */
  canViewProducts?: boolean;
  canManageProducts?: boolean;
  /** Clinic Store — incoming orders (`store.order.read` / `.manage`). */
  canViewStoreOrders?: boolean;
  canManageStoreOrders?: boolean;
  /** Pick store supervisors among the staff (`supervisor.assign`). */
  canAssignSupervisors?: boolean;
  /** Breeders + fields (`clinic.client.read` / `.manage`). */
  canViewClients?: boolean;
  canManageClients?: boolean;
  /** Breeder / field accounts (`client.account.*`). */
  canViewAccounts?: boolean;
  canChargeAccounts?: boolean;
  canRecordPayments?: boolean;
  canReverseEntries?: boolean;
  /** V36 "إدارة المنشورات" (`organization.post.manage`). */
  canManagePosts?: boolean;
  /** Part 2 — breeder / field medical records (`clinic.medical.*`). */
  canViewClientRecords?: boolean;
  canCreateClientRecords?: boolean;
  canUpdateClientRecords?: boolean;
  canDeleteClientRecords?: boolean;
  canManageClientTreatments?: boolean;
  canManageClientVaccinations?: boolean;
  canRequestClientLabs?: boolean;
  canEnterClientLabResults?: boolean;
  canViewClientNotes?: boolean;
}

export interface ClinicMedicalStats {
  medicalRecordsCount: number;
  medicalRecordsToday: number;
  vaccinationsCount: number;
  vaccinationsDueToday: number;
  remindersCount: number;
  remindersToday: number;
  /** Distinct animals per source (legacy quick-access counters). */
  medicalAnimals: number;
  vaccinationAnimals: number;
  reminderAnimals: number;
  totalDistinctAnimals: number;
  visitorsToday: number;
}

export interface ClinicAppointmentStats {
  todayCount: number;
  pendingCount: number;
  upcomingCount: number;
  appointmentAnimals: number;
}

/** A section is `null` when the caller may not read the list it summarises. */
export interface ClinicDashboardSummary {
  permissions: ClinicDashboardPermissions;
  animals: { activeCount: number } | null;
  medical: ClinicMedicalStats | null;
  appointments: ClinicAppointmentStats | null;
  /** Active breeders / fields; `null` without `clinic.client.read`. */
  clients?: { breeders: number; fields: number } | null;
  followersCount: number;
  rating: number | null;
  reviewsCount: number;
}
