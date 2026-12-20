import { clinicDashboardApi } from '@/features/clinicDashboard/api';
import type { ClinicDashboardSummary } from '@/features/clinicDashboard/types';
import { fireEvent, renderWithProviders, screen, waitFor } from '@/test-utils/render';
import { resetRouterMock, routerMock, setSearchParams } from '@/test-utils/routerMock';

import { clinicClientsApi, myClinicRelationsApi } from '../api';
import { clinicTiles, quickTiles, viewerTiles } from '../constants';
import { fieldQrPayload, parseFieldQrPayload } from '../fieldQr';
import ClinicClientSettingsScreen from '../screens/ClinicClientSettingsScreen';
import ClinicClientsScreen from '../screens/ClinicClientsScreen';
import MyClinicRelationScreen from '../screens/MyClinicRelationScreen';
import MyClinicsScreen from '../screens/MyClinicsScreen';
import {
  CLINIC_CLIENT_SECTION_KEYS,
  type ClientRelation,
  type ClinicClient,
  type SectionSetting,
} from '../types';

jest.mock('expo-router', () => require('@/test-utils/routerMock').expoRouter);

const sections = (over: Partial<Record<string, Partial<SectionSetting>>> = {}): SectionSetting[] =>
  CLINIC_CLIENT_SECTION_KEYS.map((key) => ({
    key,
    active: true,
    quick: false,
    shared: false,
    ...over[key],
  }));

const breeder: ClinicClient = {
  id: 'b1',
  kind: 'BREEDER',
  displayName: 'أبو أحمد',
  phone: '07701234567',
  address: 'بغداد',
  animalTypes: 'أغنام',
  clinicNote: 'ملاحظة داخلية',
  photoUrl: null,
  linkStatus: 'UNLINKED',
  linkedUser: null,
  contactUserId: null,
  farm: null,
  archivedAt: null,
  archiveReason: null,
  sections: sections({ contact: { quick: true } }),
  sectionsCustomized: false,
  createdAt: '',
};

const page = (items: ClinicClient[]) => ({
  items,
  meta: { page: 1, pageSize: 20, total: items.length, totalPages: 1 },
});

function dashboard(manage: boolean): ClinicDashboardSummary {
  return {
    permissions: { canViewClients: true, canManageClients: manage } as never,
    animals: null,
    medical: null,
    appointments: null,
    clients: { breeders: 1, fields: 0 },
    followersCount: 0,
    rating: null,
    reviewsCount: 0,
  };
}

describe('clinic clients — pure helpers', () => {
  it('field QR carries only the public ID, never a farm join code', () => {
    expect(fieldQrPayload('K7M4QXR')).toBe('bytari-field:K7M4QXR');
    expect(parseFieldQrPayload('bytari-field:k7m4qxr')).toBe('K7M4QXR');
    expect(parseFieldQrPayload('bytari-farm:ABCDEFG')).toBeNull();
    expect(parseFieldQrPayload('bytari-field:SHORT')).toBeNull();
  });

  it('clinic tiles skip viewer-only + unbuilt sections; ≤4 shortcuts; viewer tiles only what exists', () => {
    const all = sections({ contact: { quick: true }, owner_info: { shared: true } });
    const records = ['vacc', 'treat', 'animals', 'exam', 'lab', 'appoint', 'remind', 'rx', 'files'];
    // Client accounts ("الديون", "تسجيل تسديد", "كشف الحساب") and sales
    // ("المواد المباعة", "الوصولات") are real tiles now.
    expect(clinicTiles(all).map((s) => s.key)).toEqual([
      'contact',
      'vacc',
      'treat',
      'debt',
      ...records.slice(2),
      'notes',
      'finitems',
      'finreceipts',
      'finpay',
      'finstatement',
    ]);
    // A member who may not read records gets no dead record tiles.
    expect(clinicTiles(all, (k) => k === 'contact').map((s) => s.key)).toEqual(['contact']);
    expect(quickTiles(sections()).length).toBeLessThanOrEqual(4);
    // Notes are never a viewer tile (never shared).
    expect(viewerTiles(all).map((s) => s.key)).toEqual([
      'contact',
      'vacc',
      'treat',
      'debt',
      ...records.slice(2),
      'finitems',
      'finreceipts',
      'finstatement',
      'owner_payments',
      'owner_info',
      'owner_catalog',
      'owner_alerts',
      'owner_orders',
    ]);
  });
});

describe('ClinicClientsScreen', () => {
  const list = jest.spyOn(clinicClientsApi, 'list');
  const getSummary = jest.spyOn(clinicDashboardApi, 'getSummary');
  const lookup = jest.spyOn(clinicClientsApi, 'lookupAccount');
  const link = jest.spyOn(clinicClientsApi, 'requestBreederLink');
  const lookupFarm = jest.spyOn(clinicClientsApi, 'lookupFarm');
  const fieldLink = jest.spyOn(clinicClientsApi, 'requestFieldLink');

  beforeEach(() => {
    resetRouterMock();
    setSearchParams({ organizationId: 'c1', kind: 'BREEDER' });
    list.mockReset().mockImplementation(async (_o, f) => page(f.archived ? [] : [breeder]));
    getSummary.mockReset().mockResolvedValue(dashboard(true));
    lookup.mockReset();
    link.mockReset();
    lookupFarm.mockReset();
    fieldLink.mockReset();
  });

  it('lists breeders; the expanded card shows its shortcuts and "show more" opens the profile', async () => {
    renderWithProviders(<ClinicClientsScreen />);
    await waitFor(() => expect(screen.getByText('أبو أحمد')).toBeOnTheScreen());
    expect(screen.getByText('ملاحظة داخلية')).toBeOnTheScreen();
    expect(screen.getByText('غير مرتبط بحساب')).toBeOnTheScreen();
    fireEvent.press(screen.getByRole('button', { name: 'أبو أحمد' }));
    expect(screen.getByTestId('section-contact')).toBeOnTheScreen();
    fireEvent.press(screen.getByText('إظهار المزيد'));
    expect(routerMock.push).toHaveBeenCalledWith('/(app)/clinic-dashboard/c1/clients/b1');
    expect(list).toHaveBeenCalledWith(
      'c1',
      expect.objectContaining({ kind: 'BREEDER', archived: false }),
    );
  });

  it('read-only member: no add button and no customization', async () => {
    getSummary.mockResolvedValue(dashboard(false));
    renderWithProviders(<ClinicClientsScreen />);
    await waitFor(() => expect(screen.getByText('أبو أحمد')).toBeOnTheScreen());
    expect(screen.queryByRole('button', { name: 'إضافة مربي' })).toBeNull();
  });

  it('adds a breeder by exact account lookup → linked at once (no approval step)', async () => {
    lookup.mockResolvedValue({ account: { id: 'u9', name: 'سعد' }, existing: null });
    link.mockResolvedValue({ ...breeder, id: 'b2', linkStatus: 'LINKED' });
    renderWithProviders(<ClinicClientsScreen />);
    await waitFor(() => expect(screen.getByText('أبو أحمد')).toBeOnTheScreen());
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'إضافة مربي' })).toBeOnTheScreen(),
    );
    fireEvent.press(screen.getByRole('button', { name: 'إضافة مربي' }));
    fireEvent.press(screen.getByRole('button', { name: 'البحث عن حساب بيطري' }));
    fireEvent.changeText(screen.getByTestId('link-query'), 'saad@example.com');
    fireEvent.press(screen.getByTestId('link-search'));
    await waitFor(() => expect(screen.getByText('سعد')).toBeOnTheScreen());
    expect(lookup).toHaveBeenCalledWith('c1', 'saad@example.com');
    fireEvent.press(screen.getByRole('button', { name: 'ربط مباشر' }));
    await waitFor(() => expect(link).toHaveBeenCalledWith('c1', { userId: 'u9' }));
  });

  it('adds a field by its public ID → linked at once', async () => {
    setSearchParams({ organizationId: 'c1', kind: 'FIELD' });
    list.mockResolvedValue(page([]));
    lookupFarm.mockResolvedValue({
      farm: {
        id: 'f1',
        name: 'حقل النور',
        publicCode: 'K7M4QXR',
        species: 'POULTRY',
      },
      existing: null,
    });
    fieldLink.mockResolvedValue({ ...breeder, kind: 'FIELD', id: 'x' });
    renderWithProviders(<ClinicClientsScreen />);
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'إضافة حقل' })).toBeOnTheScreen(),
    );
    fireEvent.press(screen.getByRole('button', { name: 'إضافة حقل' }));
    fireEvent.changeText(screen.getByLabelText('ID الحقل'), 'k7m4qxr');
    fireEvent.press(screen.getByRole('button', { name: 'بحث' }));
    await waitFor(() => expect(screen.getByText('حقل النور')).toBeOnTheScreen());
    expect(lookupFarm).toHaveBeenCalledWith('c1', 'K7M4QXR');
    fireEvent.press(screen.getByRole('button', { name: 'ربط مباشر' }));
    await waitFor(() => expect(fieldLink).toHaveBeenCalledWith('c1', { farmCode: 'K7M4QXR' }));
  });
});

describe('ClinicClientSettingsScreen', () => {
  const defaults = jest.spyOn(clinicClientsApi, 'defaultSections');
  const save = jest.spyOn(clinicClientsApi, 'saveSections');

  beforeEach(() => {
    resetRouterMock();
    setSearchParams({ organizationId: 'c1', kind: 'BREEDER' });
    defaults.mockReset().mockResolvedValue(sections());
    save.mockReset().mockImplementation(async (_o, input) => input.sections);
  });

  it('locked sections are "clinic only" with no share switch; a 5th shortcut is refused; saves with the scope', async () => {
    renderWithProviders(<ClinicClientSettingsScreen />);
    await waitFor(() => expect(screen.getByText('إدارة الأيقونات')).toBeOnTheScreen());
    // Breeder medical sections are locked (vacc, treat, exam, lab, rx, files, notes, animals, finpay, finbill).
    expect(screen.getAllByText('للعيادة فقط')).toHaveLength(10);
    for (const label of ['تواصل', 'اللقاحات', 'العلاجات', 'الديون', 'الحيوانات']) {
      fireEvent.press(screen.getByRole('button', { name: `اختصار: ${label}` }));
    }
    expect(screen.getAllByText('مختصر')).toHaveLength(4);
    fireEvent.press(screen.getByRole('button', { name: 'حفظ التخصيص' }));
    await waitFor(() => expect(save).toHaveBeenCalled());
    const input = save.mock.calls[0]![1];
    expect(input.scope).toBe('allfuture');
    expect(input.kind).toBe('BREEDER');
    expect(input.sections.filter((s) => s.quick)).toHaveLength(4);
  });
});

const relation = (over: Partial<ClientRelation> = {}): ClientRelation => ({
  relationId: 'r1',
  kind: 'BREEDER',
  linkStatus: 'LINKED',
  clinic: { id: 'c1', name: 'عيادة الرحمة', address: 'بغداد', phone: '0770', logoUrl: null },
  farm: null,
  sections: [
    { key: 'contact', active: true, quick: true, shared: true },
    { key: 'owner_info', active: true, quick: false, shared: true },
  ],
  requestedAt: null,
  leftAt: null,
  previous: false,
  ...over,
});

describe('client viewer — عياداتي', () => {
  const list = jest.spyOn(myClinicRelationsApi, 'list');
  const get = jest.spyOn(myClinicRelationsApi, 'get');
  const respond = jest.spyOn(myClinicRelationsApi, 'respond');
  const leave = jest.spyOn(myClinicRelationsApi, 'leave');

  beforeEach(() => {
    resetRouterMock();
    list.mockReset();
    get.mockReset();
    respond.mockReset();
    leave.mockReset();
  });

  it('shows linked clinics and a "previous" row with its count — no invitation / accept step', async () => {
    setSearchParams({ kind: 'BREEDER' });
    list.mockResolvedValue([
      relation(),
      relation({
        relationId: 'old',
        linkStatus: 'LEFT',
        previous: true,
        clinic: { ...relation().clinic, name: 'عيادة قديمة' },
      }),
    ]);
    renderWithProviders(<MyClinicsScreen />);
    await waitFor(() => expect(screen.getByText('العيادات السابقة (1)')).toBeOnTheScreen());
    // V18: previous clinics live on their own page.
    expect(screen.queryByText('عيادة قديمة')).toBeNull();
    expect(screen.queryByText('طلبات الربط')).toBeNull();
    expect(screen.queryByRole('button', { name: 'قبول' })).toBeNull();
    fireEvent.press(screen.getAllByLabelText(relation().clinic.name)[0]!);
    expect(routerMock.push).toHaveBeenCalledWith('/(app)/my-clinics/r1');
    expect(respond).not.toHaveBeenCalled();
    expect(list).toHaveBeenCalledWith('BREEDER', undefined);
    fireEvent.press(screen.getByTestId('my-orgs-previous'));
    expect(routerMock.push).toHaveBeenLastCalledWith('/(app)/my-clinics?kind=BREEDER&previous=1');
  });

  it('the previous page lists only previous clinics', async () => {
    setSearchParams({ kind: 'BREEDER', previous: '1' });
    list.mockResolvedValue([
      relation(),
      relation({
        relationId: 'old',
        linkStatus: 'LEFT',
        previous: true,
        clinic: { ...relation().clinic, name: 'عيادة قديمة' },
      }),
    ]);
    renderWithProviders(<MyClinicsScreen />);
    await waitFor(() => expect(screen.getByText('عيادة قديمة')).toBeOnTheScreen());
    expect(screen.queryByText(relation().clinic.name)).toBeNull();
    expect(screen.queryByTestId('my-orgs-previous')).toBeNull();
  });

  it('a linked clinic shows only shared sections; leaving needs confirmation', async () => {
    setSearchParams({ relationId: 'r1' });
    get.mockResolvedValue(relation());
    leave.mockResolvedValue(relation({ linkStatus: 'LEFT', previous: true }));
    renderWithProviders(<MyClinicRelationScreen />);
    await waitFor(() => expect(screen.getByTestId('section-owner_info')).toBeOnTheScreen());
    expect(screen.queryByTestId('section-owner_catalog')).toBeNull();
    fireEvent.press(screen.getByTestId('section-owner_info'));
    expect(routerMock.push).toHaveBeenCalledWith('/(app)/my-clinics/info?relationId=r1');
    fireEvent.press(screen.getByRole('button', { name: 'مغادرة العيادة' }));
    expect(leave).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.getByText('مغادرة العيادة؟')).toBeOnTheScreen());
    const buttons = screen.getAllByRole('button', { name: 'مغادرة العيادة' });
    fireEvent.press(buttons[buttons.length - 1]!);
    await waitFor(() => expect(leave).toHaveBeenCalledWith('r1'));
  });
});

afterAll(() => jest.restoreAllMocks());
