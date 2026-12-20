import { myClientAccountsApi } from '@/features/clientAccounts/api';
import { notificationsApi } from '@/features/notifications/api';
import type { AppNotification } from '@/features/notifications/types';
import { mySalesApi } from '@/features/sales/api';
import MyItemsScreen, { groupMaterials } from '@/features/sales/screens/MyItemsScreen';
import type { ViewerItem } from '@/features/sales/types';
import { apiClient } from '@/services/api';
import { fireEvent, renderWithProviders, screen, waitFor } from '@/test-utils/render';
import { resetRouterMock, routerMock, setSearchParams } from '@/test-utils/routerMock';

import { myClinicRelationsApi } from '../api';
import MyClinicRelationScreen from '../screens/MyClinicRelationScreen';
import MyClinicsScreen from '../screens/MyClinicsScreen';
import MyHerdScreen from '../screens/MyHerdScreen';
import MyRelationAlertsScreen from '../screens/MyRelationAlertsScreen';
import MyRelationInfoScreen from '../screens/MyRelationInfoScreen';
import type { ClientRelation } from '../types';

jest.mock('expo-router', () => require('@/test-utils/routerMock').expoRouter);

const relation = (over: Partial<ClientRelation> = {}): ClientRelation => ({
  relationId: 'r1',
  kind: 'CUSTOMER',
  linkStatus: 'LINKED',
  clinic: {
    id: 'o1',
    name: 'مكتب الرحمة',
    address: 'الموصل',
    phone: '07700000000',
    logoUrl: null,
    type: 'VETERINARY_OFFICE',
  },
  farm: null,
  sections: [
    { key: 'contact', active: true, quick: true, shared: true },
    { key: 'debt', active: true, quick: true, shared: true },
    { key: 'finitems', active: true, quick: true, shared: true },
    { key: 'owner_info', active: true, quick: false, shared: true },
    { key: 'owner_alerts', active: true, quick: false, shared: true },
  ],
  requestedAt: null,
  leftAt: null,
  previous: false,
  ...over,
});

const line = (over: Partial<ViewerItem>): ViewerItem => ({
  receiptId: 'rc1',
  receiptNo: 1,
  saleDate: '2026-12-01',
  lineId: 'l1',
  name: 'Ivermectin',
  unit: 'علبة',
  quantity: 2,
  returnedQuantity: 0,
  unitPrice: '5000',
  lineTotal: '10000',
  ...over,
});

const pageOf = <T,>(items: T[], page = 1, totalPages = 1) => ({
  items,
  meta: { page, pageSize: 50, total: items.length, totalPages },
});

describe('groupMaterials', () => {
  it('groups by name (case / spacing insensitive), nets returns, keeps newest first', () => {
    const g = groupMaterials([
      line({ lineId: 'a', receiptNo: 2, saleDate: '2026-12-10', quantity: 1, lineTotal: '5000' }),
      line({
        lineId: 'b',
        name: 'Vitamin AD3',
        unitPrice: '2500',
        quantity: 4,
        lineTotal: '10000',
      }),
      line({ lineId: 'c', name: ' ivermectin ', quantity: 3, returnedQuantity: 1 }),
    ]);
    expect(g.map((x) => x.name)).toEqual(['Ivermectin', 'Vitamin AD3']);
    expect(g[0]).toMatchObject({ quantity: 3, amount: 15000n });
    expect(g[0]!.entries.map((e) => e.lineId)).toEqual(['a', 'c']);
    expect(g[1]).toMatchObject({ quantity: 4, amount: 10000n });
  });
});

describe('V17 / V18 viewer — المواد', () => {
  const get = jest.spyOn(myClinicRelationsApi, 'get');
  const items = jest.spyOn(mySalesApi, 'items');
  beforeEach(() => {
    resetRouterMock();
    setSearchParams({ relationId: 'r1' });
    get.mockReset().mockResolvedValue(relation());
    items.mockReset().mockResolvedValue(
      pageOf([
        line({
          lineId: 'a',
          receiptNo: 2,
          saleDate: '2026-12-10',
          quantity: 1,
          lineTotal: '5000',
        }),
        line({ lineId: 'b', receiptNo: 1 }),
      ]),
    );
  });

  it('shows each material once with its total; expanding lists the receipts', async () => {
    renderWithProviders(<MyItemsScreen />);
    await waitFor(() => expect(screen.getByTestId('my-item-ivermectin')).toBeOnTheScreen());
    expect(items).toHaveBeenCalledWith('r1', { page: 1, pageSize: 50 });
    expect(screen.getByTestId('my-item-ivermectin')).toHaveTextContent(/3 علبة/);
    expect(screen.getByTestId('my-item-ivermectin')).toHaveTextContent(/15,000/);
    fireEvent.press(screen.getByTestId('my-item-ivermectin'));
    expect(screen.getByTestId('my-item-entries-ivermectin')).toHaveTextContent(/وصل رقم 2/);
    fireEvent.press(screen.getByText(/وصل رقم 1/));
    expect(routerMock.push).toHaveBeenCalledWith('/(app)/my-accounts/r1/receipts');
  });

  it('filters by date; a reversed range is explained, not sent', async () => {
    renderWithProviders(<MyItemsScreen />);
    await waitFor(() => expect(items).toHaveBeenCalled());
    fireEvent.changeText(screen.getByTestId('my-items-from'), '2026-12-5');
    await waitFor(() =>
      expect(items).toHaveBeenLastCalledWith('r1', { page: 1, pageSize: 50, from: '2026-12-5' }),
    );
    fireEvent.changeText(screen.getByTestId('my-items-to'), '2026-12-1');
    await waitFor(() =>
      expect(screen.getByText('تاريخ البداية بعد تاريخ النهاية.')).toBeOnTheScreen(),
    );
    expect(items).not.toHaveBeenCalledWith('r1', expect.objectContaining({ to: '2026-12-1' }));
  });
});

describe('V17 / V18 viewer — الإشعارات (one relationship)', () => {
  const get = jest.spyOn(myClinicRelationsApi, 'get');
  const list = jest.spyOn(notificationsApi, 'list');
  const post = jest.spyOn(apiClient, 'post');
  const n = (id: string, read: boolean): AppNotification =>
    ({
      id,
      type: 'CLIENT_ACCOUNT_UPDATED',
      title: 'تحديث على حسابك',
      body: 'تم تسجيل حركة جديدة',
      data: { relationId: 'r1' },
      actorUserId: null,
      entityType: 'CLINIC_CLIENT',
      entityId: 'r1',
      source: { kind: 'SYSTEM' },
      read,
      readAt: read ? '2026-12-02' : null,
      createdAt: '2026-12-01T10:00:00Z',
    }) as unknown as AppNotification;
  beforeEach(() => {
    resetRouterMock();
    setSearchParams({ relationId: 'r1' });
    get.mockReset().mockResolvedValue(relation());
    list.mockReset().mockResolvedValue(pageOf([n('n1', false), n('n2', true)]) as never);
    post.mockReset().mockResolvedValue({ updated: 1 });
  });

  it('asks only for this relationship and marks only its alerts read', async () => {
    renderWithProviders(<MyRelationAlertsScreen />);
    // The read-all action appears only once an unread alert of this relationship is loaded.
    await waitFor(() => expect(screen.getByTestId('relation-alerts-read-all')).toBeOnTheScreen());
    expect(list).toHaveBeenCalledWith(expect.objectContaining({ relationId: 'r1', page: 1 }));
    fireEvent.press(screen.getByTestId('relation-alerts-read-all'));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith('/notifications/read-all', { relationId: 'r1' }),
    );
  });
});

describe('V17 / V18 viewer — ملف المكتب and leaving', () => {
  const get = jest.spyOn(myClinicRelationsApi, 'get');
  const leave = jest.spyOn(myClinicRelationsApi, 'leave');
  const account = jest.spyOn(myClientAccountsApi, 'account');
  beforeEach(() => {
    resetRouterMock();
    setSearchParams({ relationId: 'r1' });
    get.mockReset().mockResolvedValue(relation());
    leave.mockReset().mockResolvedValue(relation({ linkStatus: 'LEFT', previous: true }));
    account.mockReset().mockResolvedValue({
      relationId: 'r1',
      currency: 'IQD',
      totalCharged: '25000',
      totalPaid: '0',
      totalAdjusted: '0',
      balance: '25000',
      entryCount: 1,
      openingBalance: '0',
      openCharges: [],
      recentPayments: [],
      unread: 0,
    } as never);
  });

  it('shows the office details, opens the public profile, and states the debt before leaving', async () => {
    renderWithProviders(<MyRelationInfoScreen />);
    await waitFor(() => expect(screen.getByText('الموصل')).toBeOnTheScreen());
    expect(screen.getByText('مكتب بيطري')).toBeOnTheScreen();
    fireEvent.press(screen.getByTestId('relation-info-public'));
    expect(routerMock.push).toHaveBeenCalledWith('/(app)/organizations/discover/o1');
    fireEvent.press(screen.getByTestId('relation-info-leave'));
    await waitFor(() =>
      expect(
        screen.getByText(/الدين المستحق: 25,000 د.ع — المغادرة لا تلغي الدين./),
      ).toBeOnTheScreen(),
    );
    expect(leave).not.toHaveBeenCalled();
    const confirm = screen.getAllByRole('button', { name: 'مغادرة المكتب' });
    fireEvent.press(confirm[confirm.length - 1]!);
    await waitFor(() => expect(leave).toHaveBeenCalledWith('r1'));
  });

  it('a previous office offers no leave', async () => {
    get.mockResolvedValue(relation({ linkStatus: 'LEFT', previous: true }));
    renderWithProviders(<MyRelationInfoScreen />);
    await waitFor(() => expect(screen.getByText('الموصل')).toBeOnTheScreen());
    expect(screen.queryByTestId('relation-info-leave')).toBeNull();
  });
});

describe('V18 breeder relation page', () => {
  const get = jest.spyOn(myClinicRelationsApi, 'get');
  beforeEach(() => {
    resetRouterMock();
    setSearchParams({ relationId: 'r1' });
  });

  it('hero leave icon, section count, materials/alerts tiles and the herd card', async () => {
    get.mockResolvedValue(
      relation({
        kind: 'BREEDER',
        clinic: { ...relation().clinic, name: 'عيادة الرحمة', type: 'CLINIC' },
      }),
    );
    renderWithProviders(<MyClinicRelationScreen />);
    await waitFor(() => expect(screen.getByTestId('relation-leave')).toBeOnTheScreen());
    expect(screen.getByTestId('relation-sections-count')).toHaveTextContent('5 قسم');
    fireEvent.press(screen.getByTestId('section-finitems'));
    expect(routerMock.push).toHaveBeenLastCalledWith('/(app)/my-accounts/r1/items');
    fireEvent.press(screen.getByTestId('section-owner_alerts'));
    expect(routerMock.push).toHaveBeenLastCalledWith('/(app)/my-clinics/alerts?relationId=r1');
    fireEvent.press(screen.getByTestId('relation-herd'));
    expect(routerMock.push).toHaveBeenLastCalledWith('/(app)/my-clinics/herd');
  });

  it('no herd card for an office customer', async () => {
    get.mockResolvedValue(relation());
    renderWithProviders(<MyClinicRelationScreen />);
    await waitFor(() => expect(screen.getByTestId('relation-leave')).toBeOnTheScreen());
    expect(screen.queryByTestId('relation-herd')).toBeNull();
  });

  it('"إدارة الحقول" opens the existing farm modules', () => {
    renderWithProviders(<MyHerdScreen />);
    fireEvent.press(screen.getByTestId('herd-sheep'));
    expect(routerMock.push).toHaveBeenLastCalledWith('/(app)/livestock');
    fireEvent.press(screen.getByTestId('herd-poultry'));
    expect(routerMock.push).toHaveBeenLastCalledWith('/(app)/poultry');
  });
});

describe('V17 "مكاتبي" search', () => {
  const list = jest.spyOn(myClinicRelationsApi, 'list');
  it('filters current offices by name or address', async () => {
    resetRouterMock();
    setSearchParams({ kind: 'CUSTOMER' });
    list.mockReset().mockResolvedValue([
      relation(),
      relation({
        relationId: 'r2',
        clinic: { ...relation().clinic, id: 'o2', name: 'مكتب النور', address: 'أربيل' },
      }),
    ]);
    renderWithProviders(<MyClinicsScreen />);
    await waitFor(() => expect(screen.getByText('مكتب النور')).toBeOnTheScreen());
    fireEvent.changeText(screen.getByTestId('my-orgs-search'), 'أربيل');
    await waitFor(() => expect(screen.queryByText('مكتب الرحمة')).toBeNull());
    expect(screen.getByText('مكتب النور')).toBeOnTheScreen();
    fireEvent.changeText(screen.getByTestId('my-orgs-search'), 'غير موجود');
    await waitFor(() => expect(screen.getByText('لا توجد مكاتب مطابقة')).toBeOnTheScreen());
  });
});

afterAll(() => jest.restoreAllMocks());
