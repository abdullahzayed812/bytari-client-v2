import { organizationAnimalsApi } from '@/features/animals/api';
import type { ClinicPet } from '@/features/animals/types';
import { clinicClientsApi } from '@/features/clinicClients/api';
import type { ClinicClient } from '@/features/clinicClients/types';
import { petCodeFromInput } from '@/features/pets/petCode';
import { ApiError } from '@/services/api';
import { fireEvent, renderWithProviders, screen, waitFor } from '@/test-utils/render';
import { resetRouterMock, routerMock } from '@/test-utils/routerMock';

import { classifyClinicCode } from '../clinicCode';
import { ClinicSearch } from '../components';

jest.mock('expo-router', () => require('@/test-utils/routerMock').expoRouter);
// The camera is replaced by a button that "scans" a fixed code.
let mockScannedCode = '';
jest.mock('@/features/animals/components/AnimalCodeScannerModal', () => ({
  AnimalCodeScannerModal: ({
    visible,
    onScanned,
  }: {
    visible: boolean;
    onScanned: (c: string) => void;
  }) => {
    const { Pressable, Text } = require('react-native');
    return visible ? (
      <Pressable accessibilityRole="button" onPress={() => onScanned(mockScannedCode)}>
        <Text>FAKE SCAN</Text>
      </Pressable>
    ) : null;
  },
}));

const MILO_ID = '1a2b3c4d-0000-4000-8000-000000000001';
const STRANGER_ID = '9f9f9f9f-0000-4000-8000-000000000009';

const milo: ClinicPet = {
  animalId: MILO_ID,
  publicCode: 'K7M4QXR',
  firstActivityAt: '2026-01-01T00:00:00.000Z',
  lastActivityAt: '2026-01-02T00:00:00.000Z',
  animal: {
    name: 'ميلو',
    species: 'DOG',
    status: 'ACTIVE',
    breed: 'هاسكي',
    photoUrl: 'https://cdn.test/milo.jpg',
  },
  ownerName: 'زينب كريم',
};
const page = (items: ClinicPet[]) => ({
  items,
  meta: { page: 1, pageSize: 50, total: items.length, totalPages: 1 },
});
const lookupHit = (animalId: string) => ({
  animalId,
  publicCode: 'P9Q2RST',
  name: 'غريب',
  species: 'CAT',
  breed: null,
  photoUrl: null,
  workedWith: false,
});

describe('ClinicSearch — animals (unchanged behaviour)', () => {
  const list = jest.spyOn(organizationAnimalsApi, 'list');
  const lookup = jest.spyOn(organizationAnimalsApi, 'lookup');
  beforeEach(() => {
    resetRouterMock();
    list.mockReset();
    lookup.mockReset();
  });
  afterAll(() => jest.restoreAllMocks());

  const type = (text: string) =>
    fireEvent.changeText(screen.getByLabelText('رقم المعرف أو الاسم أو الهاتف'), text);

  it('idle → hint only, no request', () => {
    renderWithProviders(<ClinicSearch organizationId="c1" canOpen />);
    // Item 2 wording: breeders, fields and animals by ID or camera scan.
    expect(
      screen.getByText(
        /البحث عن المربين والحقول والحيوانات باستخدام رقم المعرف أو عبر المسح بالكاميرا/,
      ),
    ).toBeOnTheScreen();
    expect(list).not.toHaveBeenCalled();
  });

  it('results show photo, name, species/breed, owner and the SHORT pet ID; tapping opens the clinic pet file', async () => {
    list.mockResolvedValue(page([milo]));
    renderWithProviders(<ClinicSearch organizationId="c1" canOpen />);
    type('ميل');
    await waitFor(() => expect(screen.getByText('ميلو')).toBeOnTheScreen());
    expect(list).toHaveBeenLastCalledWith('c1', 1, 50, 'ميل');
    expect(screen.getByText('المالك: زينب كريم')).toBeOnTheScreen();
    expect(screen.getByText('#K7M-4QXR')).toBeOnTheScreen();
    expect(screen.queryByText(/1a2b3c4d/)).toBeNull(); // never the internal id
    expect(screen.getByText(/هاسكي/)).toBeOnTheScreen();
    expect(screen.getByText('1 نتيجة')).toBeOnTheScreen();
    fireEvent.press(screen.getByLabelText('فتح ملف ميلو'));
    expect(routerMock.push).toHaveBeenCalledWith(`/(app)/organizations/c1/animals/${MILO_ID}`);
  });

  it('free text with no match → the empty "no results" state (no open-by-ID action)', async () => {
    list.mockResolvedValue(page([]));
    renderWithProviders(<ClinicSearch organizationId="c1" canOpen />);
    type('غير موجود');
    await waitFor(() =>
      expect(screen.getByText('لم يتم العثور على نتائج مطابقة')).toBeOnTheScreen(),
    );
    expect(screen.queryByText('فتح ملف الحيوان')).toBeNull();
    expect(lookup).not.toHaveBeenCalled();
  });

  it('a failed search → error state with retry', async () => {
    list.mockRejectedValue(new ApiError({ code: 'INTERNAL_ERROR', message: 'x', status: 500 }));
    renderWithProviders(<ClinicSearch organizationId="c1" canOpen />);
    type('ميلو');
    await waitFor(() => expect(screen.getByText('إعادة المحاولة')).toBeOnTheScreen(), {
      timeout: 15_000,
    });
  }, 20_000);

  it('scanning a QR (new short code or legacy UUID link) looks the pet up and opens it — no link step', async () => {
    lookup.mockResolvedValue(lookupHit(STRANGER_ID));
    list.mockResolvedValue(page([]));
    mockScannedCode = 'p9q-2rst';
    renderWithProviders(<ClinicSearch organizationId="c1" canOpen />);
    fireEvent.press(screen.getByLabelText('مسح الباركود'));
    fireEvent.press(screen.getByText('FAKE SCAN'));
    await waitFor(() =>
      expect(routerMock.push).toHaveBeenCalledWith(
        `/(app)/organizations/c1/animals/${STRANGER_ID}`,
      ),
    );
    expect(lookup).toHaveBeenCalledWith('c1', 'P9Q2RST');

    resetRouterMock();
    mockScannedCode = `bytari://pets/${MILO_ID.toUpperCase()}`;
    lookup.mockResolvedValue(lookupHit(MILO_ID));
    fireEvent.press(screen.getByLabelText('مسح الباركود'));
    fireEvent.press(screen.getByText('FAKE SCAN'));
    await waitFor(() => expect(lookup).toHaveBeenLastCalledWith('c1', MILO_ID));
  });

  it('a typed short ID that is not one of the clinic’s pets shows its card immediately — no "open pet file" step', async () => {
    list.mockResolvedValue(page([]));
    lookup.mockResolvedValue(lookupHit(STRANGER_ID));
    renderWithProviders(<ClinicSearch organizationId="c1" canOpen />);
    type('P9Q-2RST');
    await waitFor(() => expect(screen.getByText('غريب')).toBeOnTheScreen());
    expect(lookup).toHaveBeenCalledTimes(1);
    expect(lookup).toHaveBeenCalledWith('c1', 'P9Q2RST');
    expect(screen.getByText('#P9Q-2RST')).toBeOnTheScreen();
    expect(screen.queryByText('فتح ملف الحيوان')).toBeNull();
    expect(screen.queryByText(/ليس ضمن حيوانات العيادة/)).toBeNull();
    expect(routerMock.push).not.toHaveBeenCalled(); // shown, not auto-opened
    fireEvent.press(screen.getByLabelText('فتح ملف غريب'));
    expect(routerMock.push).toHaveBeenCalledWith(`/(app)/organizations/c1/animals/${STRANGER_ID}`);
  });

  it('a typed ID that IS one of the clinic’s pets uses the clinic row, without a lookup', async () => {
    list.mockResolvedValue(page([milo]));
    renderWithProviders(<ClinicSearch organizationId="c1" canOpen />);
    type('K7M-4QXR');
    await waitFor(() => expect(screen.getByText('ميلو')).toBeOnTheScreen());
    expect(lookup).not.toHaveBeenCalled();
  });

  it('an unknown / inaccessible code → the "دي" state, no navigation', async () => {
    list.mockResolvedValue(page([]));
    lookup.mockRejectedValue(new ApiError({ code: 'NOT_FOUND', message: 'x', status: 404 }));
    renderWithProviders(<ClinicSearch organizationId="c1" canOpen />);
    type('ZZZZZZZ');
    await waitFor(() => expect(screen.getByText('دي')).toBeOnTheScreen());
    expect(lookup).toHaveBeenCalledTimes(1); // 404 is final, never retried
    expect(routerMock.push).not.toHaveBeenCalled();
  });

  it('a network failure on the ID lookup → error state with retry (not the not-found state)', async () => {
    list.mockResolvedValue(page([]));
    lookup.mockRejectedValue(new ApiError({ code: 'NETWORK_ERROR', message: 'x', status: 0 }));
    renderWithProviders(<ClinicSearch organizationId="c1" canOpen />);
    type('ZZZZZZZ');
    await waitFor(() => expect(screen.getByText('إعادة المحاولة')).toBeOnTheScreen(), {
      timeout: 15_000,
    });
    expect(screen.queryByText('دي')).toBeNull();
    lookup.mockResolvedValue(lookupHit(STRANGER_ID));
    fireEvent.press(screen.getByText('إعادة المحاولة'));
    await waitFor(() => expect(screen.getByText('غريب')).toBeOnTheScreen());
  }, 20_000);

  it('a non-operational clinic cannot open by ID or scan', async () => {
    list.mockResolvedValue(page([]));
    renderWithProviders(<ClinicSearch organizationId="c1" canOpen={false} />);
    expect(screen.queryByLabelText('مسح الباركود')).toBeNull();
    type('P9Q-2RST');
    await waitFor(() =>
      expect(screen.getByText('لم يتم العثور على نتائج مطابقة')).toBeOnTheScreen(),
    );
    expect(lookup).not.toHaveBeenCalled();
  });
});

describe('petCodeFromInput', () => {
  it('normalises short codes, extracts UUIDs from links, and rejects free text', () => {
    expect(petCodeFromInput('k7m-4qxr')).toBe('K7M4QXR');
    expect(petCodeFromInput(' K7M 4QXR ')).toBe('K7M4QXR');
    expect(petCodeFromInput('https://bytari.app/pets/K7M4QXR')).toBe('K7M4QXR');
    expect(petCodeFromInput(MILO_ID)).toBe(MILO_ID);
    expect(petCodeFromInput(`https://x.test/p/${MILO_ID.toUpperCase()}?a=1`)).toBe(MILO_ID);
    expect(petCodeFromInput('ميلو')).toBeNull();
    expect(petCodeFromInput('K7M4QX0')).toBeNull(); // 0 is not in the alphabet
  });
});

const client = (over: Partial<ClinicClient>): ClinicClient => ({
  id: 'b1',
  kind: 'BREEDER',
  displayName: 'محمد أحمد',
  phone: null,
  address: null,
  animalTypes: 'أغنام',
  clinicNote: null,
  photoUrl: null,
  linkStatus: 'LINKED',
  linkedUser: { id: 'u1', name: 'محمد أحمد', publicCode: 'G77WW8T' },
  contactUserId: 'u1',
  farm: null,
  archivedAt: null,
  archiveReason: null,
  sections: [],
  sectionsCustomized: false,
  createdAt: '2026-12-01T00:00:00.000Z',
  ...over,
});
const field = client({
  id: 'f1',
  kind: 'FIELD',
  displayName: 'حقل الربيع',
  linkedUser: null,
  farm: { id: 'farm1', name: 'حقل الربيع', publicCode: 'H4KM9PQ', species: null },
});
const clientPage = (items: ClinicClient[]) => ({
  items,
  meta: { page: 1, pageSize: 20, total: items.length, totalPages: 1 },
});

describe('ClinicSearch — breeders, fields and automatic code recognition', () => {
  // Created per test: the block above restores every mock after it runs.
  let list: jest.SpyInstance;
  let lookup: jest.SpyInstance;
  let clients: jest.SpyInstance;
  let getClient: jest.SpyInstance;
  let lookupAccount: jest.SpyInstance;
  let lookupFarm: jest.SpyInstance;
  let linkBreeder: jest.SpyInstance;
  let all: jest.SpyInstance[] = [];
  const notFound = new ApiError({ code: 'NOT_FOUND', message: 'x', status: 404 });

  beforeEach(() => {
    resetRouterMock();
    list = jest.spyOn(organizationAnimalsApi, 'list');
    lookup = jest.spyOn(organizationAnimalsApi, 'lookup');
    clients = jest.spyOn(clinicClientsApi, 'list');
    getClient = jest.spyOn(clinicClientsApi, 'get');
    lookupAccount = jest.spyOn(clinicClientsApi, 'lookupAccount');
    lookupFarm = jest.spyOn(clinicClientsApi, 'lookupFarm');
    linkBreeder = jest.spyOn(clinicClientsApi, 'requestBreederLink');
    all = [list, lookup, clients, getClient, lookupAccount, lookupFarm, linkBreeder];
    for (const s of all) s.mockReset();
    list.mockResolvedValue(page([]));
    clients.mockResolvedValue(clientPage([]));
    lookup.mockRejectedValue(notFound);
    lookupAccount.mockResolvedValue({ account: null, existing: null });
    lookupFarm.mockResolvedValue({ farm: null, existing: null });
  });
  afterAll(() => jest.restoreAllMocks());

  const render = (over: { canManageClients?: boolean; canViewAnimals?: boolean } = {}) =>
    renderWithProviders(
      <ClinicSearch
        organizationId="c1"
        canOpen
        canViewAnimals={over.canViewAnimals ?? true}
        canViewClients
        canManageClients={over.canManageClients ?? true}
      />,
    );
  const type = (text: string) =>
    fireEvent.changeText(screen.getByLabelText('رقم المعرف أو الاسم أو الهاتف'), text);
  const scan = (code: string) => {
    mockScannedCode = code;
    fireEvent.press(screen.getByLabelText('مسح الباركود'));
    fireEvent.press(screen.getByText('FAKE SCAN'));
  };

  it('a name search lists the clinic’s animals, breeders and fields in groups; tapping opens the profile', async () => {
    list.mockResolvedValue(page([milo]));
    clients.mockImplementation(async (_org: string, f: { kind: string }) =>
      clientPage(f.kind === 'BREEDER' ? [client({})] : [field]),
    );
    render();
    type('م');
    await waitFor(() => expect(screen.getByText('محمد أحمد')).toBeOnTheScreen());
    expect(screen.getByText('ميلو')).toBeOnTheScreen();
    expect(screen.getByText('حقل الربيع')).toBeOnTheScreen();
    expect(screen.getByText('الحيوانات')).toBeOnTheScreen();
    expect(screen.getByText('المربون')).toBeOnTheScreen();
    expect(screen.getByText('الحقول')).toBeOnTheScreen();
    expect(screen.getByText('3 نتيجة')).toBeOnTheScreen();
    expect(clients).toHaveBeenCalledWith(
      'c1',
      expect.objectContaining({ kind: 'BREEDER', search: 'م' }),
    );
    expect(clients).toHaveBeenCalledWith(
      'c1',
      expect.objectContaining({ kind: 'FIELD', search: 'م' }),
    );
    fireEvent.press(screen.getByTestId('search-field-f1'));
    expect(routerMock.push).toHaveBeenCalledWith('/(app)/clinic-dashboard/c1/clients/f1');
    expect(lookup).not.toHaveBeenCalled();
  });

  it('scanning a user QR opens the linked breeder directly — never a pet lookup', async () => {
    clients.mockImplementation(async (_org: string, f: { kind: string }) =>
      clientPage(f.kind === 'BREEDER' ? [client({})] : []),
    );
    render();
    scan('bytari-user:G77WW8T');
    await waitFor(() =>
      expect(routerMock.push).toHaveBeenCalledWith('/(app)/clinic-dashboard/c1/clients/b1'),
    );
    expect(clients).toHaveBeenCalledWith(
      'c1',
      expect.objectContaining({ kind: 'BREEDER', search: 'G77WW8T' }),
    );
    expect(clients).not.toHaveBeenCalledWith('c1', expect.objectContaining({ kind: 'FIELD' }));
    expect(list).not.toHaveBeenCalled();
    expect(lookup).not.toHaveBeenCalled();
  });

  it('scanning the QR of an account the clinic has no file for offers "add", which links at once', async () => {
    lookupAccount.mockResolvedValue({
      account: { id: 'u9', name: 'سارة علي', publicCode: 'G77WW8T' },
      existing: null,
    });
    linkBreeder.mockResolvedValue(client({ id: 'b9', displayName: 'سارة علي' }));
    render();
    scan('bytari-user:G77WW8T');
    await waitFor(() => expect(screen.getByText('سارة علي')).toBeOnTheScreen());
    expect(lookupAccount).toHaveBeenCalledWith('c1', 'bytari-user:G77WW8T');
    expect(screen.getByText('حساب مستخدم')).toBeOnTheScreen();
    expect(routerMock.push).not.toHaveBeenCalled(); // never auto-added
    fireEvent.press(screen.getByLabelText('إضافة إلى المربين'));
    await waitFor(() =>
      expect(routerMock.push).toHaveBeenCalledWith('/(app)/clinic-dashboard/c1/clients/b9'),
    );
    expect(linkBreeder).toHaveBeenCalledWith('c1', { userId: 'u9' });
  });

  it('a field QR resolves only as a field; an archived file found by lookup is opened, not re-added', async () => {
    lookupFarm.mockResolvedValue({
      farm: { id: 'farm1', name: 'حقل الربيع', publicCode: 'H4KM9PQ', species: null },
      existing: { id: 'f1', linkStatus: 'LEFT', archived: true },
    });
    getClient.mockResolvedValue({ ...field, archivedAt: '2026-12-10T00:00:00.000Z' });
    render();
    scan('bytari-field:H4KM9PQ');
    await waitFor(() =>
      expect(routerMock.push).toHaveBeenCalledWith('/(app)/clinic-dashboard/c1/clients/f1'),
    );
    expect(lookupAccount).not.toHaveBeenCalled();
    expect(lookup).not.toHaveBeenCalled();
  });

  it('a farm STAFF join QR is never treated as a field ID', async () => {
    render();
    scan('bytari-farm:JOIN-1234');
    await waitFor(() => expect(screen.getByText(/رمز انضمام لطاقم المزرعة/)).toBeOnTheScreen());
    for (const s of all) expect(s).not.toHaveBeenCalled();
  });

  it('a scanned bare ID matching a pet AND an account lists both, labelled, without opening either', async () => {
    lookup.mockResolvedValue({
      animalId: STRANGER_ID,
      publicCode: 'P9Q2RST',
      name: 'غريب',
      species: 'CAT',
      breed: null,
      photoUrl: null,
      workedWith: false,
    });
    lookupAccount.mockResolvedValue({
      account: { id: 'u9', name: 'سارة علي', publicCode: 'P9Q2RST' },
      existing: null,
    });
    render();
    scan('P9Q2RST');
    await waitFor(() => expect(screen.getByText('سارة علي')).toBeOnTheScreen());
    expect(screen.getByText('غريب')).toBeOnTheScreen();
    expect(screen.getByText(/يطابق أكثر من نوع/)).toBeOnTheScreen();
    expect(routerMock.push).not.toHaveBeenCalled();
    expect(lookup).toHaveBeenCalledWith('c1', 'P9Q2RST');
    expect(lookupFarm).toHaveBeenCalledWith('c1', 'P9Q2RST');
  });

  it('staff without "manage" never call the account / farm lookups; an unknown ID is "not found"', async () => {
    render({ canManageClients: false });
    type('bytari-user:G77WW8T');
    await waitFor(() => expect(screen.getByText('دي')).toBeOnTheScreen());
    expect(lookupAccount).not.toHaveBeenCalled();
    expect(lookupFarm).not.toHaveBeenCalled();
  });

  it('an unrecognised scan says so and calls nothing', async () => {
    render();
    scan('hello world');
    await waitFor(() => expect(screen.getByText('لم يتم التعرف على هذا الرمز.')).toBeOnTheScreen());
    for (const s of all) expect(s).not.toHaveBeenCalled();
  });
});

describe('classifyClinicCode', () => {
  it('reads typed and scanned values with the same rules', () => {
    expect(classifyClinicCode('bytari-user:g77ww8t', 'scanned')).toEqual({
      type: 'user',
      code: 'G77WW8T',
    });
    expect(classifyClinicCode('bytari-field:H4KM9PQ', 'typed')).toEqual({
      type: 'field',
      code: 'H4KM9PQ',
    });
    expect(classifyClinicCode('bytari-farm:ABC-123', 'scanned')).toEqual({ type: 'farmJoin' });
    expect(classifyClinicCode('ID: G77-WW8T', 'typed')).toEqual({ type: 'any', code: 'G77WW8T' });
    expect(classifyClinicCode('k7m-4qxr', 'scanned')).toEqual({ type: 'any', code: 'K7M4QXR' });
    expect(classifyClinicCode(MILO_ID, 'scanned')).toEqual({ type: 'pet', code: MILO_ID });
    expect(classifyClinicCode('https://bytari.app/pets/K7M4QXR', 'scanned')).toEqual({
      type: 'pet',
      code: 'K7M4QXR',
    });
    expect(classifyClinicCode('بغداد', 'typed')).toEqual({ type: 'text', text: 'بغداد' });
    expect(classifyClinicCode('بغداد', 'scanned')).toEqual({ type: 'unknown' });
    // A malformed prefixed code is not silently reinterpreted as another type.
    expect(classifyClinicCode('bytari-user:BAD', 'scanned')).toEqual({ type: 'unknown' });
    expect(classifyClinicCode('bytari-field:00000000', 'typed')).toEqual({ type: 'unknown' });
  });
});
