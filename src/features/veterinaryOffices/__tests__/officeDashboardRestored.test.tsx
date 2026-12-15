import { chatApi } from '@/features/chat/api/chatApi';
import { financeApi } from '@/features/finance';
import { officeCustomersApi } from '@/features/officeCustomers/api';
import { organizationsApi } from '@/features/organizations';
import { organizationSubscriptionApi } from '@/features/organizations/api';
import { subscriptionsApi } from '@/features/subscriptions';
import { fireEvent, renderWithProviders, screen, waitFor } from '@/test-utils/render';
import { resetRouterMock, routerMock, setSearchParams } from '@/test-utils/routerMock';

import { veterinaryOfficeDashboardApi, veterinaryOfficeProductsApi } from '../dashboard/api';
import VeterinaryOfficeDashboardHomeScreen from '../dashboard/screens/VeterinaryOfficeDashboardHomeScreen';
import VeterinaryOfficeProductsManageScreen from '../dashboard/screens/VeterinaryOfficeProductsManageScreen';

jest.mock('expo-router', () => require('@/test-utils/routerMock').expoRouter);

const office = (over: Record<string, unknown> = {}) =>
  ({
    id: 'o1',
    type: 'VETERINARY_OFFICE',
    name: 'مكتب الشفاء',
    description: null,
    status: 'ACTIVE',
    decisionReason: null,
    details: {
      subscriptionStatus: 'ACTIVE',
      subscriptionEndDate: '2099-01-01',
      freeTrialEnded: true,
    },
    myRole: 'OWNER',
    ...over,
  }) as never;

const product = (id: string, isHidden: boolean) =>
  ({
    id,
    name: isHidden ? 'منتج مخفي' : 'منتج ظاهر',
    isHidden,
    status: 'ACTIVE',
    price: '1000',
    currency: 'IQD',
    imageUrls: [],
    productType: 'MEDICINE',
  }) as never;

const customer = {
  id: 'k1',
  kind: 'CUSTOMER',
  displayName: 'أحمد محمد',
  phone: '07701112222',
  customerType: 'VETERINARIAN',
  linkStatus: 'LINKED',
  linkedUser: { id: 'u1', name: 'أحمد محمد', publicCode: 'W2F28ZV' },
  archivedAt: null,
  photoUrl: null,
} as never;

beforeEach(() => {
  resetRouterMock();
  setSearchParams({ organizationId: 'o1' });
  jest.spyOn(organizationsApi, 'get').mockResolvedValue(office());
  jest
    .spyOn(veterinaryOfficeDashboardApi, 'getSummary')
    .mockResolvedValue({ followersCount: 0, productsCount: 1, rating: null } as never);
  jest
    .spyOn(organizationSubscriptionApi, 'listRenewalRequests')
    .mockResolvedValue({ items: [] } as never);
  jest
    .spyOn(chatApi, 'getUnreadSummary')
    .mockResolvedValue({ unreadConversations: 0, unreadMessages: 0 });
  jest
    .spyOn(subscriptionsApi, 'info')
    .mockResolvedValue({ subject: 'VETERINARY_OFFICE', freeTrialDays: 30 } as never);
  jest
    .spyOn(financeApi, 'alerts')
    .mockResolvedValue({ total: 0, stock: [], clientDues: [], supplierDues: [] });
});
afterAll(() => jest.restoreAllMocks());

describe('Office dashboard — back control + customer search', () => {
  it('back sits in the profile card and goes back in history', async () => {
    renderWithProviders(<VeterinaryOfficeDashboardHomeScreen />);
    await waitFor(() => expect(screen.getByTestId('office-profile-card-back')).toBeOnTheScreen());
    fireEvent.press(screen.getByTestId('office-profile-card-back'));
    expect(routerMock.back).toHaveBeenCalled();
  });

  it('finds a customer by account ID and opens the profile', async () => {
    const list = jest.spyOn(officeCustomersApi, 'list').mockImplementation(async (_o, p) => ({
      items: p.archived ? [] : [customer],
      meta: { page: 1, pageSize: 20, total: p.archived ? 0 : 1, totalPages: 1 },
    }));
    renderWithProviders(<VeterinaryOfficeDashboardHomeScreen />);
    await waitFor(() => expect(screen.getByTestId('office-customer-search')).toBeOnTheScreen());
    fireEvent.changeText(screen.getByLabelText('رقم المعرف أو الاسم أو الهاتف'), 'W2F-28ZV');
    await waitFor(() => expect(screen.getByTestId('office-search-customer-k1')).toBeOnTheScreen());
    expect(list).toHaveBeenCalledWith('o1', expect.objectContaining({ search: 'W2F28ZV' }));
    fireEvent.press(screen.getByTestId('office-search-customer-k1'));
    expect(routerMock.push).toHaveBeenCalledWith('/(app)/office-customers/o1/k1');
  });

  it('an unknown account ID offers "إضافة كزبون"; a field ID is named as such', async () => {
    jest.spyOn(officeCustomersApi, 'list').mockResolvedValue({
      items: [],
      meta: { page: 1, pageSize: 20, total: 0, totalPages: 1 },
    });
    const lookup = jest.spyOn(officeCustomersApi, 'lookupAccount').mockResolvedValue({
      account: { id: 'u9', name: 'زهير علي', publicCode: 'K7M4QXR' },
      existing: null,
    });
    renderWithProviders(<VeterinaryOfficeDashboardHomeScreen />);
    await waitFor(() => expect(screen.getByTestId('office-customer-search')).toBeOnTheScreen());
    fireEvent.changeText(screen.getByLabelText('رقم المعرف أو الاسم أو الهاتف'), 'K7M4QXR');
    await waitFor(() => expect(screen.getByTestId('office-search-add')).toBeOnTheScreen());
    expect(lookup).toHaveBeenCalledWith('o1', 'K7M4QXR');
    fireEvent.changeText(
      screen.getByLabelText('رقم المعرف أو الاسم أو الهاتف'),
      'bytari-field:K7M4QXR',
    );
    await waitFor(() => expect(screen.getByText(/معرف حقل وليس معرف حساب/)).toBeOnTheScreen());
  });
});

describe('Office products page — add + shown / hidden', () => {
  it('has "إضافة منتج" and a hidden tab where a product can be shown again', async () => {
    const list = jest
      .spyOn(veterinaryOfficeProductsApi, 'list')
      .mockImplementation(async (_o, f) => ({
        items: f.hidden ? [product('h1', true)] : [product('s1', false)],
        meta: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
      }));
    const update = jest
      .spyOn(veterinaryOfficeProductsApi, 'update')
      .mockResolvedValue(product('h1', false));
    renderWithProviders(<VeterinaryOfficeProductsManageScreen />);
    await waitFor(() => expect(screen.getByText('منتج ظاهر')).toBeOnTheScreen());
    fireEvent.press(screen.getByTestId('office-products-add'));
    expect(routerMock.push).toHaveBeenCalledWith('/(app)/organizations/o1/office-products/create');
    fireEvent.press(screen.getByText('المخفية (1)'));
    await waitFor(() => expect(screen.getByText('منتج مخفي')).toBeOnTheScreen());
    expect(list).toHaveBeenCalledWith('o1', expect.objectContaining({ hidden: true }));
    fireEvent.press(screen.getByText('إظهار'));
    await waitFor(() =>
      expect(update).toHaveBeenCalledWith('o1', 'h1', expect.objectContaining({ isHidden: false })),
    );
  });
});
