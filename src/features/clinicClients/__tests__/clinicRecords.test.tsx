import { Linking } from 'react-native';

import { clinicDashboardApi } from '@/features/clinicDashboard/api';
import type { ClinicDashboardSummary } from '@/features/clinicDashboard/types';
import { notificationHref } from '@/features/notifications/constants';
import { ApiError } from '@/services/api';
import { fireEvent, renderWithProviders, screen, waitFor } from '@/test-utils/render';
import { resetRouterMock, routerMock, setSearchParams } from '@/test-utils/routerMock';

import {
  clinicClientsApi,
  clinicRecordsApi,
  myClinicRecordsApi,
  myClinicRelationsApi,
} from '../api';
import { recordAccess } from '../recordAccess';
import ClientRecordsScreen from '../screens/ClientRecordsScreen';
import ClinicLabsScreen from '../screens/ClinicLabsScreen';
import MyClinicRelationScreen from '../screens/MyClinicRelationScreen';
import ViewerRecordsScreen from '../screens/ViewerRecordsScreen';
import {
  CLINIC_CLIENT_SECTION_KEYS,
  type ClientRelation,
  type ClinicClient,
  type ClinicRecord,
  type SectionStats,
  type ViewerRecord,
} from '../types';

jest.mock('expo-router', () => require('@/test-utils/routerMock').expoRouter);

const ALL_PERMS = {
  canViewClients: true,
  canManageClients: true,
  canViewClientRecords: true,
  canCreateClientRecords: true,
  canUpdateClientRecords: true,
  canDeleteClientRecords: true,
  canManageClientTreatments: true,
  canManageClientVaccinations: true,
  canRequestClientLabs: true,
  canEnterClientLabResults: true,
  canViewClientNotes: true,
};

function dashboard(perms: Partial<typeof ALL_PERMS>): ClinicDashboardSummary {
  return {
    permissions: perms as never,
    animals: null,
    medical: null,
    appointments: null,
    clients: { breeders: 1, fields: 0 },
    followersCount: 0,
    rating: null,
    reviewsCount: 0,
  };
}

const client: ClinicClient = {
  id: 'b1',
  kind: 'BREEDER',
  displayName: 'أبو أحمد',
  phone: null,
  address: null,
  animalTypes: null,
  clinicNote: null,
  photoUrl: null,
  linkStatus: 'LINKED',
  linkedUser: null,
  contactUserId: null,
  farm: null,
  archivedAt: null,
  archiveReason: null,
  sections: CLINIC_CLIENT_SECTION_KEYS.map((key) => ({
    key,
    active: true,
    quick: false,
    shared: key === 'appoint',
  })),
  sectionsCustomized: false,
  createdAt: '',
};

const stats = (over: Partial<SectionStats> = {}): SectionStats => ({
  total: 1,
  shared: 0,
  withAttachment: 0,
  headCount: 0,
  upcomingDoses: 0,
  active: 0,
  upcoming: 0,
  completed: 0,
  pending: 0,
  important: 0,
  ...over,
});

const record = (over: Partial<ClinicRecord> = {}): ClinicRecord => ({
  id: 'r1',
  clientId: 'b1',
  section: 'exam',
  entryMode: 'FULL',
  title: 'إسهال في القطيع',
  details: 'سوائل وراحة',
  date: '2026-12-01',
  time: null,
  reminderDate: '2026-12-08',
  status: null,
  headCount: null,
  animal: { recordId: null, label: 'قطيع الأغنام' },
  data: { temperature: 39.5, diagnosis: 'التهاب معوي' },
  shared: false,
  attachment: null,
  createdBy: { userId: 'u1', name: 'د. سارة' },
  createdAt: '',
  updatedAt: '',
  edited: false,
  version: 1,
  ...over,
});

const page = <T,>(items: T[], s: SectionStats = stats({ total: items.length })) => ({
  items,
  stats: s,
  meta: { page: 1, pageSize: 20, total: items.length, totalPages: 1 },
});

const notFound = () =>
  new ApiError({ code: 'NOT_FOUND' as never, message: 'not found', status: 404 });

describe('recordAccess — UI mirror of the server rules', () => {
  it('needs medical.read; notes also need the notes permission; writes need the section permission', () => {
    expect(recordAccess(ALL_PERMS, 'exam')).toEqual({
      read: true,
      create: true,
      update: true,
      remove: true,
    });
    const staff = { ...ALL_PERMS, canDeleteClientRecords: false };
    expect(recordAccess(staff, 'treat').remove).toBe(false);
    const readOnly = { canViewClientRecords: true };
    expect(recordAccess(readOnly, 'lab')).toEqual({
      read: true,
      create: false,
      update: false,
      remove: false,
    });
    expect(recordAccess(readOnly, 'notes').read).toBe(false);
    const noRx = { ...ALL_PERMS, canManageClientTreatments: false };
    expect(recordAccess(noRx, 'rx').create).toBe(false);
    expect(recordAccess(noRx, 'exam').create).toBe(true);
    expect(recordAccess(undefined, 'exam').read).toBe(false);
  });
});

describe('ClientRecordsScreen (clinic)', () => {
  const getSummary = jest.spyOn(clinicDashboardApi, 'getSummary');
  const getClient = jest.spyOn(clinicClientsApi, 'get');
  const list = jest.spyOn(clinicRecordsApi, 'list');
  const create = jest.spyOn(clinicRecordsApi, 'create');
  const remove = jest.spyOn(clinicRecordsApi, 'remove');
  const setStatus = jest.spyOn(clinicRecordsApi, 'setStatus');
  const animals = jest.spyOn(clinicRecordsApi, 'animals');
  const attachment = jest.spyOn(clinicRecordsApi, 'attachment');
  const openURL = jest.spyOn(Linking, 'openURL');

  beforeEach(() => {
    resetRouterMock();
    setSearchParams({ organizationId: 'c1', clientId: 'b1', section: 'exam' });
    getSummary.mockReset().mockResolvedValue(dashboard(ALL_PERMS));
    getClient.mockReset().mockResolvedValue(client);
    list.mockReset().mockResolvedValue(page([record()], stats({ total: 1, shared: 0 })));
    create.mockReset().mockImplementation(async (_o, _c, input) => record({ ...input } as never));
    remove.mockReset().mockResolvedValue(undefined);
    setStatus.mockReset();
    animals.mockReset().mockResolvedValue([]);
    attachment.mockReset();
    openURL.mockReset().mockResolvedValue(true);
  });

  it('shows the section hero, the record card and its actions', async () => {
    renderWithProviders(<ClientRecordsScreen />);
    await waitFor(() => expect(screen.getByText('إسهال في القطيع')).toBeOnTheScreen());
    expect(screen.getAllByText('سجل الزيارات والفحوصات').length).toBeGreaterThan(0);
    expect(screen.getByText('قطيع الأغنام', { exact: false })).toBeOnTheScreen();
    expect(screen.getByText('أضيف بواسطة: د. سارة')).toBeOnTheScreen();
    expect(screen.getByTestId('record-add')).toBeOnTheScreen();
    expect(screen.getByTestId('record-quick')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'تعديل السجل' })).toBeOnTheScreen();
    expect(list).toHaveBeenCalledWith('c1', 'b1', 'exam', 1, 20);
  });

  it('a read-only member sees records but no add / edit / delete', async () => {
    getSummary.mockResolvedValue(dashboard({ canViewClients: true, canViewClientRecords: true }));
    renderWithProviders(<ClientRecordsScreen />);
    await waitFor(() => expect(screen.getByText('إسهال في القطيع')).toBeOnTheScreen());
    expect(screen.queryByTestId('record-add')).toBeNull();
    expect(screen.queryByRole('button', { name: 'تعديل السجل' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'حذف السجل' })).toBeNull();
  });

  it('notes without the notes permission → no access, nothing listed', async () => {
    setSearchParams({ organizationId: 'c1', clientId: 'b1', section: 'notes' });
    getSummary.mockResolvedValue(dashboard({ ...ALL_PERMS, canViewClientNotes: false }));
    renderWithProviders(<ClientRecordsScreen />);
    await waitFor(() =>
      expect(screen.getByText('لا تملك صلاحية الوصول إلى هذا القسم')).toBeOnTheScreen(),
    );
    expect(screen.queryByText('إسهال في القطيع')).toBeNull();
  });

  it('a 404 (another clinic’s client, or an unknown id) shows no access', async () => {
    list.mockRejectedValue(notFound());
    renderWithProviders(<ClientRecordsScreen />);
    await waitFor(() =>
      expect(screen.getByText('لا تملك صلاحية الوصول إلى هذا القسم')).toBeOnTheScreen(),
    );
  });

  it('quick entry sends a QUICK record with a request id, title and today’s date', async () => {
    renderWithProviders(<ClientRecordsScreen />);
    await waitFor(() => expect(screen.getByTestId('record-quick')).toBeOnTheScreen());
    fireEvent.press(screen.getByTestId('record-quick'));
    await waitFor(() => expect(screen.getByText(/عنوان السجل/)).toBeOnTheScreen());
    // Required title missing → nothing is sent.
    fireEvent.press(screen.getByTestId('record-save'));
    expect(create).not.toHaveBeenCalled();
    fireEvent.changeText(screen.getByLabelText('عنوان السجل'), 'زيارة سريعة');
    fireEvent.press(screen.getByTestId('record-save'));
    await waitFor(() => expect(create).toHaveBeenCalled());
    const input = create.mock.calls[0]![2];
    expect(input.section).toBe('exam');
    expect(input.entryMode).toBe('QUICK');
    expect(input.title).toBe('زيارة سريعة');
    expect(input.clientRequestId).toMatch(/.{8,}/);
    expect(input.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(input.shared).toBe(false);
  });

  it('the full exam form validates numbers and sends section data', async () => {
    renderWithProviders(<ClientRecordsScreen />);
    await waitFor(() => expect(screen.getByTestId('record-add')).toBeOnTheScreen());
    fireEvent.press(screen.getByTestId('record-add'));
    await waitFor(() => expect(screen.getByText(/سبب الزيارة/)).toBeOnTheScreen());
    fireEvent.changeText(screen.getByLabelText('سبب الزيارة / الشكوى'), 'حمى');
    fireEvent.changeText(screen.getByLabelText('درجة الحرارة (°C)'), 'abc');
    fireEvent.press(screen.getByTestId('record-save'));
    expect(create).not.toHaveBeenCalled();
    expect(screen.getByText('أدخل رقماً صحيحاً')).toBeOnTheScreen();
    fireEvent.changeText(screen.getByLabelText('درجة الحرارة (°C)'), '40.1');
    fireEvent.changeText(screen.getByLabelText('التشخيص'), 'حمى نزفية');
    fireEvent.press(screen.getByTestId('record-save'));
    await waitFor(() => expect(create).toHaveBeenCalled());
    const input = create.mock.calls[0]![2];
    expect(input.entryMode).toBe('FULL');
    expect(input.data).toEqual(
      expect.objectContaining({ temperature: 40.1, diagnosis: 'حمى نزفية' }),
    );
  });

  it('delete asks for confirmation and sends the record version', async () => {
    renderWithProviders(<ClientRecordsScreen />);
    await waitFor(() => expect(screen.getByText('إسهال في القطيع')).toBeOnTheScreen());
    fireEvent.press(screen.getByRole('button', { name: 'حذف السجل' }));
    expect(remove).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.getByText('هل تريد حذف هذا السجل؟')).toBeOnTheScreen());
    const buttons = screen.getAllByRole('button', { name: 'حذف السجل' });
    fireEvent.press(buttons[buttons.length - 1]!);
    await waitFor(() => expect(remove).toHaveBeenCalledWith('c1', 'b1', 'r1', 1));
  });

  it('appointments: "تم" completes a scheduled appointment', async () => {
    setSearchParams({ organizationId: 'c1', clientId: 'b1', section: 'appoint' });
    const appt = record({
      id: 'a1',
      section: 'appoint',
      title: 'زيارة ميدانية',
      status: 'SCHEDULED',
      time: '10:30',
      reminderDate: null,
      data: {},
      version: 3,
    });
    list.mockResolvedValue(page([appt]));
    setStatus.mockResolvedValue({ ...appt, status: 'COMPLETED', version: 4 });
    renderWithProviders(<ClientRecordsScreen />);
    await waitFor(() => expect(screen.getByText('زيارة ميدانية')).toBeOnTheScreen());
    fireEvent.press(screen.getByRole('button', { name: 'تم' }));
    await waitFor(() =>
      expect(setStatus).toHaveBeenCalledWith('c1', 'b1', 'a1', {
        status: 'COMPLETED',
        expectedVersion: 3,
      }),
    );
  });

  it('an attachment opens through a short-lived signed link fetched on demand', async () => {
    list.mockResolvedValue(
      page([
        record({
          attachment: { name: 'report.pdf', mimeType: 'application/pdf', size: 1000 },
        }),
      ]),
    );
    attachment.mockResolvedValue({
      url: 'https://signed.example/x',
      name: 'report.pdf',
      mimeType: 'application/pdf',
      expiresInSeconds: 300,
    } as never);
    renderWithProviders(<ClientRecordsScreen />);
    await waitFor(() => expect(screen.getByText('إسهال في القطيع')).toBeOnTheScreen());
    fireEvent.press(screen.getByRole('button', { name: 'فتح / تنزيل' }));
    await waitFor(() => expect(openURL).toHaveBeenCalledWith('https://signed.example/x'));
    expect(attachment).toHaveBeenCalledWith('c1', 'b1', 'r1');
  });

  it('an archived client is read-only: adding shows the restore hint', async () => {
    getClient.mockResolvedValue({ ...client, archivedAt: '2026-12-01T00:00:00Z' });
    renderWithProviders(<ClientRecordsScreen />);
    await waitFor(() => expect(screen.getByTestId('record-add')).toBeOnTheScreen());
    fireEvent.press(screen.getByTestId('record-add'));
    await waitFor(() => expect(screen.getByText('استعد المربي قبل تعديل السجل')).toBeOnTheScreen());
    expect(screen.queryByTestId('record-save')).toBeNull();
  });
});

const viewerRecord = (over: Partial<ViewerRecord> = {}): ViewerRecord => ({
  id: 'v1',
  section: 'lab',
  entryMode: 'FULL',
  title: 'فحص البروسيلا',
  details: null,
  date: '2026-12-01',
  time: null,
  reminderDate: null,
  status: 'PENDING',
  headCount: null,
  animalLabel: null,
  data: { sample: 'دم' },
  attachment: null,
  createdByName: 'عيادة الرحمة',
  createdAt: '',
  resultWithheld: true,
  ...over,
});

const relation = (over: Partial<ClientRelation> = {}): ClientRelation => ({
  relationId: 'rel1',
  kind: 'BREEDER',
  linkStatus: 'LINKED',
  clinic: { id: 'c1', name: 'عيادة الرحمة', address: null, phone: null, logoUrl: null },
  farm: null,
  sections: [
    { key: 'contact', active: true, quick: true, shared: true },
    { key: 'lab', active: true, quick: false, shared: true },
  ],
  requestedAt: null,
  leftAt: null,
  previous: false,
  ...over,
});

describe('client read-only records', () => {
  const vList = jest.spyOn(myClinicRecordsApi, 'list');
  const counters = jest.spyOn(myClinicRecordsApi, 'counters');
  const markRead = jest.spyOn(myClinicRecordsApi, 'markRead');
  const getRelation = jest.spyOn(myClinicRelationsApi, 'get');

  beforeEach(() => {
    resetRouterMock();
    vList.mockReset().mockResolvedValue(page([viewerRecord()]));
    counters.mockReset().mockResolvedValue([{ section: 'lab', unread: 2, due: 0 }]);
    markRead.mockReset().mockResolvedValue(undefined);
    getRelation.mockReset().mockResolvedValue(relation());
  });

  it('a shared lab still under review shows the test but withholds the result', async () => {
    setSearchParams({ relationId: 'rel1', section: 'lab' });
    renderWithProviders(<ViewerRecordsScreen />);
    await waitFor(() => expect(screen.getByText('فحص البروسيلا')).toBeOnTheScreen());
    expect(screen.getByText('النتيجة قيد المراجعة لدى العيادة')).toBeOnTheScreen();
    // No clinic actions on the client side.
    expect(screen.queryByRole('button', { name: 'تعديل السجل' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'حذف السجل' })).toBeNull();
    await waitFor(() => expect(markRead).toHaveBeenCalledWith('rel1', 'lab'));
  });

  it('a former client (404) or the private notes section sees "not shared"', async () => {
    setSearchParams({ relationId: 'rel1', section: 'lab' });
    vList.mockRejectedValue(notFound());
    renderWithProviders(<ViewerRecordsScreen />);
    await waitFor(() =>
      expect(screen.getByText('هذا القسم غير مشترك من العيادة.')).toBeOnTheScreen(),
    );
    expect(markRead).not.toHaveBeenCalled();
  });

  it('notes are never requested from the client side', async () => {
    setSearchParams({ relationId: 'rel1', section: 'notes' });
    renderWithProviders(<ViewerRecordsScreen />);
    await waitFor(() =>
      expect(screen.getByText('هذا القسم غير مشترك من العيادة.')).toBeOnTheScreen(),
    );
    expect(vList).not.toHaveBeenCalledWith('rel1', 'notes', expect.anything(), expect.anything());
  });

  it('relation tiles show unread counters and open the shared record section', async () => {
    setSearchParams({ relationId: 'rel1' });
    renderWithProviders(<MyClinicRelationScreen />);
    await waitFor(() => expect(screen.getByTestId('section-lab')).toBeOnTheScreen());
    await waitFor(() => expect(screen.getByText('2')).toBeOnTheScreen());
    fireEvent.press(screen.getByTestId('section-lab'));
    expect(routerMock.push).toHaveBeenCalledWith(
      '/(app)/my-clinics/records?relationId=rel1&section=lab',
    );
  });
});

describe('ClinicLabsScreen — التحاليل', () => {
  const labs = jest.spyOn(clinicRecordsApi, 'labs');

  beforeEach(() => {
    resetRouterMock();
    setSearchParams({ organizationId: 'c1' });
    labs.mockReset().mockResolvedValue({
      items: [
        {
          id: 'l1',
          title: 'فحص البروسيلا',
          date: '2026-12-01',
          status: 'ABNORMAL',
          data: {},
          client: { id: 'f1', kind: 'FIELD', name: 'حقل الأمل', archived: false },
        } as never,
      ],
      meta: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
    });
  });

  it('lists breeder and field labs, filters by status and opens the client’s lab section', async () => {
    renderWithProviders(<ClinicLabsScreen />);
    await waitFor(() => expect(screen.getByText('فحص البروسيلا')).toBeOnTheScreen());
    expect(screen.getByText('حقل الأمل', { exact: false })).toBeOnTheScreen();
    fireEvent.press(screen.getByTestId('lab-l1'));
    expect(routerMock.push).toHaveBeenCalledWith(
      '/(app)/clinic-dashboard/c1/clients/records?clientId=f1&section=lab',
    );
    fireEvent.press(screen.getAllByText('غير طبيعية')[0]!);
    await waitFor(() =>
      expect(labs).toHaveBeenCalledWith('c1', expect.objectContaining({ status: 'ABNORMAL' })),
    );
  });
});

describe('CLINIC_RECORD_SHARED notification', () => {
  it('opens the shared section of the relation (ids only, no medical content needed)', () => {
    const n = {
      type: 'CLINIC_RECORD_SHARED',
      entityType: 'CLINIC_CLIENT',
      entityId: 'rel1',
      data: { relationId: 'rel1', section: 'lab', organizationId: 'c1' },
    };
    expect(notificationHref(n as never)).toBe(
      '/(app)/my-clinics/records?relationId=rel1&section=lab',
    );
  });
});

afterAll(() => jest.restoreAllMocks());
