import { organizationsApi } from '@/features/organizations/api';
import {
  CLINIC_CLIENT_SECTION_KEYS,
  type ClinicClient,
  type SectionSetting,
} from '@/features/clinicClients/types';
import { ApiError } from '@/services/api';
import { fireEvent, renderWithProviders, screen, waitFor } from '@/test-utils/render';
import { resetRouterMock, routerMock, setSearchParams } from '@/test-utils/routerMock';

import { officeCustomersApi } from '../api';
import OfficeCustomerProfileScreen from '../screens/OfficeCustomerProfileScreen';
import OfficeCustomersScreen from '../screens/OfficeCustomersScreen';
import { officeTiles } from '../sections';

jest.mock('expo-router', () => require('@/test-utils/routerMock').expoRouter);

const sections = (): SectionSetting[] =>
  CLINIC_CLIENT_SECTION_KEYS.map((key) => ({ key, active: true, quick: false, shared: true }));

const customer: ClinicClient = {
  id: 'k1',
  kind: 'CUSTOMER',
  displayName: 'أحمد محمد علي',
  phone: '07701112222',
  address: 'الموصل',
  animalTypes: null,
  customerType: 'VETERINARIAN',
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
const office = (myRole: string, myPermissions?: string[]) =>
  ({ id: 'o1', type: 'VETERINARY_OFFICE', name: 'مكتب الرحمة', myRole, myPermissions }) as never;

describe('office customer tiles', () => {
  it('contact, dates, notes + account sections, each behind its permission', () => {
    const keys = (c: { canViewAccounts: boolean; canPay: boolean }) =>
      officeTiles(sections(), c).map((s) => s.key);
    expect(keys({ canViewAccounts: true, canPay: true })).toEqual([
      'contact',
      'debt',
      'appoint',
      'notes',
      'finpay',
      'finstatement',
    ]);
    // Slice C: dates and notes need only office.customer.read (as the profile itself).
    expect(keys({ canViewAccounts: false, canPay: false })).toEqual([
      'contact',
      'appoint',
      'notes',
    ]);
  });
});

describe('OfficeCustomersScreen', () => {
  const get = jest.spyOn(organizationsApi, 'get');
  const list = jest.spyOn(officeCustomersApi, 'list');
  const counts = jest.spyOn(officeCustomersApi, 'counts');
  const create = jest.spyOn(officeCustomersApi, 'create');
  beforeEach(() => {
    resetRouterMock();
    setSearchParams({ organizationId: 'o1' });
    get.mockReset().mockResolvedValue(office('STAFF'));
    list.mockReset().mockResolvedValue({
      items: [customer],
      meta: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
    });
    counts.mockReset().mockResolvedValue({ active: 1, linked: 0, archived: 2 });
    create.mockReset().mockResolvedValue({ ...customer, id: 'k2' });
  });

  it('shows the totals and the customer; "إضافة زبون" creates a virtual customer with its type', async () => {
    renderWithProviders(<OfficeCustomersScreen />);
    await waitFor(() => expect(screen.getByText('أحمد محمد علي')).toBeOnTheScreen());
    expect(screen.getByText('طبيب بيطري')).toBeOnTheScreen();
    expect(screen.getByText('الزبائن المؤرشفون (2)')).toBeOnTheScreen();
    fireEvent.press(screen.getByTestId('customers-add'));
    // The add flow opens on "registered"; a virtual customer is the second choice.
    fireEvent.press(screen.getByText('زبون بدون حساب'));
    fireEvent.changeText(screen.getByTestId('customer-name'), 'عمر خالد');
    fireEvent.press(screen.getByText('صاحب حقل'));
    fireEvent.press(screen.getByTestId('customer-save'));
    await waitFor(() =>
      expect(create).toHaveBeenCalledWith(
        'o1',
        expect.objectContaining({ displayName: 'عمر خالد', customerType: 'FIELD_OWNER' }),
      ),
    );
    await waitFor(() =>
      expect(routerMock.push).toHaveBeenCalledWith('/(app)/office-customers/o1/k2'),
    );
  });

  it('adds a REGISTERED customer by ID with the chosen type (no approval step)', async () => {
    const lookup = jest.spyOn(officeCustomersApi, 'lookupAccount').mockResolvedValue({
      account: { id: 'u9', name: 'زهير علي', publicCode: 'W2F28ZV' },
      existing: null,
    });
    const link = jest
      .spyOn(officeCustomersApi, 'requestLink')
      .mockResolvedValue({ ...customer, id: 'k9', linkStatus: 'LINKED' });
    renderWithProviders(<OfficeCustomersScreen />);
    await waitFor(() => expect(screen.getByText('أحمد محمد علي')).toBeOnTheScreen());
    fireEvent.press(screen.getByTestId('customers-add'));
    fireEvent.changeText(screen.getByTestId('link-query'), 'bytari-user:W2F28ZV');
    fireEvent.press(screen.getByTestId('link-search'));
    await waitFor(() => expect(screen.getByText('زهير علي')).toBeOnTheScreen());
    expect(lookup).toHaveBeenCalledWith('o1', 'bytari-user:W2F28ZV');
    // The list card also shows this type; the chip in the sheet is the last match.
    fireEvent.press(screen.getAllByText('طبيب بيطري').at(-1)!);
    fireEvent.press(screen.getByTestId('link-send'));
    await waitFor(() =>
      expect(link).toHaveBeenCalledWith('o1', { userId: 'u9', customerType: 'VETERINARIAN' }),
    );
    await waitFor(() =>
      expect(routerMock.push).toHaveBeenCalledWith('/(app)/office-customers/o1/k9'),
    );
  });

  it('an account already on file offers its file, never a second one', async () => {
    jest.spyOn(officeCustomersApi, 'lookupAccount').mockResolvedValue({
      account: { id: 'u9', name: 'زهير علي', publicCode: 'W2F28ZV' },
      existing: { id: 'k1', linkStatus: 'LINKED', archived: false },
    });
    const link = jest.spyOn(officeCustomersApi, 'requestLink').mockReset();
    renderWithProviders(<OfficeCustomersScreen />);
    await waitFor(() => expect(screen.getByText('أحمد محمد علي')).toBeOnTheScreen());
    fireEvent.press(screen.getByTestId('customers-add'));
    fireEvent.changeText(screen.getByTestId('link-query'), 'W2F28ZV');
    fireEvent.press(screen.getByTestId('link-search'));
    await waitFor(() => expect(screen.getByTestId('link-open-existing')).toBeOnTheScreen());
    expect(screen.queryByTestId('link-send')).toBeNull();
    fireEvent.press(screen.getByTestId('link-open-existing'));
    expect(routerMock.push).toHaveBeenCalledWith('/(app)/office-customers/o1/k1');
    expect(link).not.toHaveBeenCalled();
  });

  it('a lookup miss says why (a field ID is not an account)', async () => {
    jest.spyOn(officeCustomersApi, 'lookupAccount').mockResolvedValue({
      account: null,
      existing: null,
      miss: { reason: 'WRONG_KIND', kind: 'field' },
    });
    renderWithProviders(<OfficeCustomersScreen />);
    await waitFor(() => expect(screen.getByText('أحمد محمد علي')).toBeOnTheScreen());
    fireEvent.press(screen.getByTestId('customers-add'));
    fireEvent.changeText(screen.getByTestId('link-query'), 'K7M4QXR');
    fireEvent.press(screen.getByTestId('link-search'));
    await waitFor(() => expect(screen.getByText(/هذا معرف حقل وليس معرف حساب/)).toBeOnTheScreen());
  });

  it('a duplicate phone offers the existing file or "add anyway"', async () => {
    create.mockReset().mockRejectedValueOnce(
      new ApiError({
        message: 'dup',
        code: 'CLINIC_CLIENT_ALREADY_EXISTS' as never,
        status: 409,
        details: [{ path: 'phone', message: 'k1', rule: 'duplicatePhone' }] as never,
      }),
    );
    create.mockResolvedValueOnce({ ...customer, id: 'k3' });
    renderWithProviders(<OfficeCustomersScreen />);
    await waitFor(() => expect(screen.getByText('أحمد محمد علي')).toBeOnTheScreen());
    fireEvent.press(screen.getByTestId('customers-add'));
    fireEvent.press(screen.getByText('زبون بدون حساب'));
    fireEvent.changeText(screen.getByTestId('customer-name'), 'أحمد');
    fireEvent.changeText(screen.getByTestId('customer-phone'), '07701112222');
    fireEvent.press(screen.getByTestId('customer-save'));
    await waitFor(() => expect(screen.getByTestId('customer-duplicate-phone')).toBeOnTheScreen());
    fireEvent.press(screen.getByTestId('customer-duplicate-add'));
    await waitFor(() =>
      expect(create).toHaveBeenLastCalledWith(
        'o1',
        expect.objectContaining({ phone: '07701112222', allowDuplicatePhone: true }),
      ),
    );
  });

  it('a member without the customer permission gets no list request', async () => {
    get.mockResolvedValue(office('SUPERVISOR', []));
    renderWithProviders(<OfficeCustomersScreen />);
    await waitFor(() =>
      expect(screen.getByText('ليس لديك صلاحية عرض الحسابات.')).toBeOnTheScreen(),
    );
    expect(list).not.toHaveBeenCalled();
  });
});

describe('OfficeCustomerProfileScreen — linking needs the customer’s consent', () => {
  const get = jest.spyOn(organizationsApi, 'get');
  const one = jest.spyOn(officeCustomersApi, 'get');
  const lookup = jest.spyOn(officeCustomersApi, 'lookupAccount');
  const link = jest.spyOn(officeCustomersApi, 'requestLink');
  beforeEach(() => {
    resetRouterMock();
    setSearchParams({ organizationId: 'o1', clientId: 'k1' });
    get.mockReset().mockResolvedValue(office('OWNER'));
    one.mockReset().mockResolvedValue(customer);
    lookup.mockReset();
    link.mockReset().mockResolvedValue({ ...customer, linkStatus: 'PENDING' });
  });

  it('exact lookup → link request on THIS file (same id, so the account carries over)', async () => {
    lookup.mockResolvedValue({ account: { id: 'u9', name: 'أحمد' }, existing: null });
    renderWithProviders(<OfficeCustomerProfileScreen />);
    await waitFor(() => expect(screen.getByTestId('customer-link')).toBeOnTheScreen());
    fireEvent.press(screen.getByTestId('customer-link'));
    fireEvent.changeText(screen.getByTestId('link-query'), 'ahmad@example.com');
    fireEvent.press(screen.getByTestId('link-search'));
    await waitFor(() => expect(screen.getByTestId('link-send')).toBeOnTheScreen());
    fireEvent.press(screen.getByTestId('link-send'));
    await waitFor(() => expect(link).toHaveBeenCalledWith('o1', { userId: 'u9', clientId: 'k1' }));
  });

  it('an account already on another file of this office is not offered for linking', async () => {
    lookup.mockResolvedValue({
      account: { id: 'u9', name: 'أحمد' },
      existing: { id: 'k7', linkStatus: 'LINKED', archived: false },
    });
    renderWithProviders(<OfficeCustomerProfileScreen />);
    await waitFor(() => expect(screen.getByTestId('customer-link')).toBeOnTheScreen());
    fireEvent.press(screen.getByTestId('customer-link'));
    fireEvent.changeText(screen.getByTestId('link-query'), '07709999999');
    fireEvent.press(screen.getByTestId('link-search'));
    await waitFor(() =>
      expect(screen.getByText('هذا الحساب مرتبط بملف آخر لدى المكتب.')).toBeOnTheScreen(),
    );
    expect(screen.queryByTestId('link-send')).toBeNull();
  });
});
