import { clinicClientsApi } from '@/features/clinicClients/api';
import ClinicClientProfileScreen from '@/features/clinicClients/screens/ClinicClientProfileScreen';
import ClinicClientsScreen from '@/features/clinicClients/screens/ClinicClientsScreen';
import {
  CLINIC_CLIENT_SECTION_KEYS,
  type ClinicClient,
  type SectionSetting,
} from '@/features/clinicClients/types';
import { clinicDashboardApi } from '@/features/clinicDashboard/api';
import { officeCustomersApi } from '@/features/officeCustomers/api';
import OfficeCustomerProfileScreen from '@/features/officeCustomers/screens/OfficeCustomerProfileScreen';
import OfficeCustomersScreen from '@/features/officeCustomers/screens/OfficeCustomersScreen';
import { organizationsApi } from '@/features/organizations/api';
import { fireEvent, renderWithProviders, screen, waitFor } from '@/test-utils/render';
import { resetRouterMock, routerMock, setSearchParams } from '@/test-utils/routerMock';

import { salesApi } from '../api';
import { isOpenForSale } from '../clientSale';
import NewSaleScreen from '../screens/NewSaleScreen';
import ReceiptsScreen from '../screens/ReceiptsScreen';

jest.mock('expo-router', () => require('@/test-utils/routerMock').expoRouter);
jest.mock('expo-camera', () => ({
  CameraView: () => null,
  useCameraPermissions: () => [{ granted: true }, jest.fn()],
}));

const sections = (): SectionSetting[] =>
  CLINIC_CLIENT_SECTION_KEYS.map((key) => ({ key, active: true, quick: false, shared: false }));

const base: ClinicClient = {
  id: 'b1',
  kind: 'BREEDER',
  displayName: 'أبو أحمد',
  phone: '07701234567',
  address: 'بغداد',
  animalTypes: 'أغنام',
  clinicNote: null,
  photoUrl: null,
  linkStatus: 'UNLINKED',
  linkedUser: null,
  contactUserId: null,
  farm: null,
  archivedAt: null,
  archiveReason: null,
  sections: sections(),
  sectionsCustomized: false,
  createdAt: '',
};
const breeder = base;
const field: ClinicClient = {
  ...base,
  id: 'f1',
  kind: 'FIELD',
  displayName: 'حقل الأمل',
  linkStatus: 'LINKED',
  farm: { id: 'farm1', name: 'حقل الأمل', publicCode: 'K7M4QXR', species: 'SHEEP' },
};
const customer: ClinicClient = {
  ...base,
  id: 'k1',
  kind: 'CUSTOMER',
  displayName: 'أحمد محمد علي',
  animalTypes: null,
  customerType: 'VETERINARIAN',
};
const page = (items: ClinicClient[]) => ({
  items,
  meta: { page: 1, pageSize: 20, total: items.length, totalPages: 1 },
});
const org = (type: 'CLINIC' | 'VETERINARY_OFFICE', myRole: string, myPermissions?: string[]) =>
  ({
    id: 'o1',
    type,
    name: 'المؤسسة',
    status: 'ACTIVE',
    myRole,
    myPermissions,
    details: {},
  }) as never;

describe('isOpenForSale — mirrors the server rule', () => {
  it('open: active breeder / customer, linked field; closed: archived, left, declined, unlinked field', () => {
    expect(isOpenForSale(breeder)).toBe(true);
    expect(isOpenForSale(customer)).toBe(true);
    expect(isOpenForSale(field)).toBe(true);
    expect(isOpenForSale({ ...breeder, archivedAt: '2026-12-01' })).toBe(false);
    expect(isOpenForSale({ ...breeder, linkStatus: 'LEFT' })).toBe(false);
    expect(isOpenForSale({ ...customer, linkStatus: 'DECLINED' })).toBe(false);
    expect(isOpenForSale({ ...field, linkStatus: 'PENDING' })).toBe(false);
    expect(isOpenForSale(null)).toBe(false);
  });
});

describe('"بيع" on the clinic breeder and field cards', () => {
  const get = jest.spyOn(organizationsApi, 'get');
  const list = jest.spyOn(clinicClientsApi, 'list');
  const summary = jest.spyOn(clinicDashboardApi, 'getSummary');
  beforeEach(() => {
    resetRouterMock();
    get.mockReset().mockResolvedValue(org('CLINIC', 'STAFF'));
    summary.mockReset().mockResolvedValue({
      permissions: { canViewClients: true, canManageClients: false },
      clients: { breeders: 1, fields: 1 },
    } as never);
    list
      .mockReset()
      .mockImplementation(async (_o, f) =>
        page(f.archived ? [] : f.kind === 'FIELD' ? [field] : [breeder]),
      );
  });

  it.each([
    ['BREEDER', breeder],
    ['FIELD', field],
  ] as const)(
    '%s: expanding the card shows "بيع" → a new receipt for that client',
    async (kind, c) => {
      setSearchParams({ organizationId: 'o1', kind });
      renderWithProviders(<ClinicClientsScreen />);
      await waitFor(() => expect(screen.getByText(c.displayName)).toBeOnTheScreen());
      // Collapsed: no action yet.
      expect(screen.queryByTestId(`sell-${c.id}`)).toBeNull();
      fireEvent.press(screen.getByRole('button', { name: c.displayName }));
      await waitFor(() => expect(screen.getByTestId(`sell-${c.id}`)).toBeOnTheScreen());
      expect(screen.getByTestId(`sell-${c.id}`)).toHaveTextContent(/بيع/);
      expect(screen.getByRole('button', { name: `بيع إلى ${c.displayName}` })).toBeOnTheScreen();
      fireEvent.press(screen.getByTestId(`sell-${c.id}`));
      expect(routerMock.push).toHaveBeenCalledWith(`/(app)/org-sales/o1/new?clientId=${c.id}`);
    },
  );

  it('no "بيع" for an archived file, or for a member who may not sell', async () => {
    setSearchParams({ organizationId: 'o1', kind: 'BREEDER' });
    list.mockImplementation(async () => page([{ ...breeder, archivedAt: '2026-12-01' }]));
    const archived = renderWithProviders(<ClinicClientsScreen />);
    await waitFor(() => expect(screen.getByText(breeder.displayName)).toBeOnTheScreen());
    fireEvent.press(screen.getByRole('button', { name: breeder.displayName }));
    expect(screen.queryByTestId('sell-b1')).toBeNull();
    archived.unmount();

    list.mockImplementation(async () => page([breeder]));
    get.mockResolvedValue(org('CLINIC', 'SUPERVISOR', ['clinic.client.read']));
    renderWithProviders(<ClinicClientsScreen />);
    await waitFor(() => expect(screen.getByText(breeder.displayName)).toBeOnTheScreen());
    fireEvent.press(screen.getByRole('button', { name: breeder.displayName }));
    await waitFor(() => expect(get).toHaveBeenCalled());
    expect(screen.queryByTestId('sell-b1')).toBeNull();
  });
});

describe('"بيع" on the office customer card and profile', () => {
  const get = jest.spyOn(organizationsApi, 'get');
  const list = jest.spyOn(officeCustomersApi, 'list');
  const counts = jest.spyOn(officeCustomersApi, 'counts');
  const one = jest.spyOn(officeCustomersApi, 'get');
  beforeEach(() => {
    resetRouterMock();
    setSearchParams({ organizationId: 'o1', clientId: 'k1' });
    get.mockReset().mockResolvedValue(org('VETERINARY_OFFICE', 'STAFF'));
    list.mockReset().mockResolvedValue(page([customer]));
    counts.mockReset().mockResolvedValue({ active: 1, linked: 0, archived: 0 });
    one.mockReset().mockResolvedValue(customer);
  });

  it('the expanded customer card sells to that customer', async () => {
    renderWithProviders(<OfficeCustomersScreen />);
    await waitFor(() => expect(screen.getByText(customer.displayName)).toBeOnTheScreen());
    fireEvent.press(screen.getByRole('button', { name: customer.displayName }));
    await waitFor(() => expect(screen.getByTestId('sell-k1')).toBeOnTheScreen());
    fireEvent.press(screen.getByTestId('sell-k1'));
    expect(routerMock.push).toHaveBeenCalledWith('/(app)/org-sales/o1/new?clientId=k1');
  });

  it('the profile has "بيع" separate from the receipts section, which keeps its own route', async () => {
    renderWithProviders(<OfficeCustomerProfileScreen />);
    await waitFor(() => expect(screen.getByTestId('profile-sell')).toBeOnTheScreen());
    fireEvent.press(screen.getByTestId('section-finreceipts'));
    expect(routerMock.push).toHaveBeenLastCalledWith('/(app)/org-sales/o1?clientId=k1');
    fireEvent.press(screen.getByTestId('profile-sell'));
    expect(routerMock.push).toHaveBeenLastCalledWith('/(app)/org-sales/o1/new?clientId=k1');
  });
});

describe('"بيع" on the clinic breeder / field profile', () => {
  const get = jest.spyOn(organizationsApi, 'get');
  const one = jest.spyOn(clinicClientsApi, 'get');
  const summary = jest.spyOn(clinicDashboardApi, 'getSummary');
  beforeEach(() => {
    resetRouterMock();
    get.mockReset().mockResolvedValue(org('CLINIC', 'OWNER'));
    summary.mockReset().mockResolvedValue({
      permissions: { canViewClients: true, canManageClients: true },
    } as never);
  });

  it('field profile → "بيع"; a field the owner left has none', async () => {
    setSearchParams({ organizationId: 'o1', clientId: 'f1' });
    one.mockReset().mockResolvedValue(field);
    const open = renderWithProviders(<ClinicClientProfileScreen />);
    await waitFor(() => expect(screen.getByTestId('profile-sell')).toBeOnTheScreen());
    fireEvent.press(screen.getByTestId('profile-sell'));
    expect(routerMock.push).toHaveBeenCalledWith('/(app)/org-sales/o1/new?clientId=f1');
    open.unmount();

    one.mockResolvedValue({ ...field, linkStatus: 'LEFT' });
    renderWithProviders(<ClinicClientProfileScreen />);
    await waitFor(() => expect(screen.getByText('حقل الأمل')).toBeOnTheScreen());
    expect(screen.queryByTestId('profile-sell')).toBeNull();
  });
});

describe('the receipt opened by "بيع" / "وصل جديد"', () => {
  const get = jest.spyOn(organizationsApi, 'get');
  const one = jest.spyOn(clinicClientsApi, 'get');
  const sell = jest.spyOn(salesApi, 'sellable');
  const create = jest.spyOn(salesApi, 'createReceipt');
  const receipts = jest.spyOn(salesApi, 'receipts');
  const item = {
    id: 'i1',
    name: 'إيفرمكتين 1%',
    unit: 'علبة',
    barcode: null,
    salePrice: '5000',
    purchasePrice: null,
    imageUrl: null,
    archived: false,
    batches: [{ id: 'bt1', batchNo: 'A', expiryDate: null, quantity: 9, expired: false }],
  } as never;
  beforeEach(() => {
    resetRouterMock();
    get.mockReset().mockResolvedValue(org('CLINIC', 'STAFF'));
    one.mockReset().mockResolvedValue(breeder);
    sell.mockReset().mockResolvedValue({
      items: [item],
      meta: { page: 1, pageSize: 30, total: 1, totalPages: 1 },
    });
    create.mockReset().mockResolvedValue({ id: 'r1', receiptNo: 7 } as never);
    receipts.mockReset().mockResolvedValue({
      items: [],
      meta: { page: 1, pageSize: 20, total: 0, totalPages: 1 },
    });
  });

  it('opens with the client named on the paper and saves the receipt against that client only on save', async () => {
    setSearchParams({ organizationId: 'o1', clientId: 'b1' });
    renderWithProviders(<NewSaleScreen />);
    await waitFor(() => expect(screen.getByText('أبو أحمد')).toBeOnTheScreen());
    expect(one).toHaveBeenCalledWith('o1', 'b1');
    // Nothing is created by opening the screen.
    expect(create).not.toHaveBeenCalled();
    fireEvent.press(await screen.findByTestId('sale-pick-i1'));
    fireEvent.press(screen.getByTestId('sale-method-CREDIT'));
    fireEvent.press(screen.getByTestId('sale-save'));
    await waitFor(() => expect(create).toHaveBeenCalledTimes(1));
    expect(create.mock.calls[0]![0]).toBe('o1');
    expect(create.mock.calls[0]![1]).toMatchObject({ clientId: 'b1', paidAmount: '0' });
  });

  it('a closed client is not preselected and the screen says why', async () => {
    one.mockResolvedValue({ ...breeder, archivedAt: '2026-12-01' });
    setSearchParams({ organizationId: 'o1', clientId: 'b1' });
    renderWithProviders(<NewSaleScreen />);
    await waitFor(() =>
      expect(screen.getByText(/لا يمكن إصدار وصل لهذا العميل/)).toBeOnTheScreen(),
    );
    expect(screen.queryByText('أبو أحمد')).toBeNull();
  });

  it('the receipts section\'s "وصل جديد" is unchanged (its own button, same client filter)', async () => {
    setSearchParams({ organizationId: 'o1', clientId: 'b1' });
    renderWithProviders(<ReceiptsScreen />);
    await waitFor(() => expect(screen.getByTestId('receipts-new')).toBeOnTheScreen());
    fireEvent.press(screen.getByTestId('receipts-new'));
    expect(routerMock.push).toHaveBeenCalledWith('/(app)/org-sales/o1/new?clientId=b1');
    expect(receipts).toHaveBeenCalledWith('o1', expect.objectContaining({ clientId: 'b1' }));
  });
});
