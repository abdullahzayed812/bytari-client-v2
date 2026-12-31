import { organizationsApi } from '@/features/organizations/api';
import {
  CLINIC_PERMISSION_GROUPS,
  OFFICE_PERMISSION_GROUPS,
  orgCapabilities,
} from '@/features/organizations/constants';
import { salesApi } from '@/features/sales/api';
import type { InventoryItem } from '@/features/sales/types';
import { fireEvent, renderWithProviders, screen, waitFor } from '@/test-utils/render';
import { resetRouterMock, routerMock, setSearchParams } from '@/test-utils/routerMock';

import { financeApi } from '../api';
import { periodRange } from '../period';
import { AlertsStrip } from '../components/AlertsStrip';
import AlertsScreen from '../screens/AlertsScreen';
import ExpensesScreen from '../screens/ExpensesScreen';
import NewPurchaseScreen from '../screens/NewPurchaseScreen';
import ReportsScreen from '../screens/ReportsScreen';
import type { FinanceReport, Supplier } from '../types';

jest.mock('expo-router', () => require('@/test-utils/routerMock').expoRouter);

const org = (myRole: string, myPermissions?: string[], type = 'CLINIC') =>
  ({
    id: 'o1',
    type,
    name: 'عيادة الرحمة',
    status: 'ACTIVE',
    myRole,
    myPermissions,
    details: { address: 'بغداد', phone: '0770', subscriptionStatus: 'ACTIVE' },
  }) as never;

const page = <T,>(items: T[], sum = '0') => ({
  items,
  meta: { page: 1, pageSize: 20, total: items.length, totalPages: 1 },
  sum,
});

const supplier: Supplier = {
  id: 's1',
  name: 'شركة النور',
  phone: null,
  notes: null,
  archived: false,
  balance: '0',
  purchasesTotal: '0',
  purchasesCount: 0,
  lastPurchaseDate: null,
  createdAt: '',
};

const item = {
  id: 'i1',
  name: 'لقاح نيوكاسل',
  itemType: 'VACCINE',
  unit: 'قنينة',
  purchasePrice: '3000',
  totalQuantity: 4,
} as InventoryItem;

describe('finance capabilities', () => {
  it('suppliers, purchases, expenses and reports stay with the owner unless granted', () => {
    for (const role of ['STAFF', 'VETERINARIAN', 'SUPERVISOR']) {
      expect(orgCapabilities(role, false)).toMatchObject({
        canViewSuppliers: false,
        canCreatePurchase: false,
        canViewExpenses: false,
        canViewFinanceReports: false,
      });
    }
    expect(orgCapabilities('OWNER', false)).toMatchObject({
      canViewSuppliers: true,
      canCreatePurchase: true,
      canViewFinanceReports: true,
    });
    expect(orgCapabilities('SUPERVISOR', false, ['expense.read']).canViewExpenses).toBe(true);
    const keys = (g: readonly { permissions: readonly string[] }[]) =>
      g.flatMap((x) => [...x.permissions]);
    for (const groups of [CLINIC_PERMISSION_GROUPS, OFFICE_PERMISSION_GROUPS]) {
      expect(keys(groups)).toEqual(
        expect.arrayContaining([
          'supplier.payment',
          'purchase.create',
          'purchase.return',
          'expense.manage',
          'finance.report.read',
        ]),
      );
    }
  });

  it('maps the report tabs to business-date bounds', () => {
    expect(periodRange('today', '2026-12-13')).toEqual({ from: '2026-12-13', to: '2026-12-13' });
    expect(periodRange('week', '2026-12-03')).toEqual({ from: '2026-11-27', to: '2026-12-03' });
    expect(periodRange('month', '2026-12-13')).toEqual({ from: '2026-12-01', to: '2026-12-13' });
    expect(periodRange('year', '2026-12-13')).toEqual({ from: '2026-01-01', to: '2026-12-13' });
    expect(periodRange('all', '2026-12-13')).toEqual({});
  });
});

describe('NewPurchaseScreen', () => {
  const get = jest.spyOn(organizationsApi, 'get');
  const suppliers = jest.spyOn(financeApi, 'suppliers');
  const items = jest.spyOn(salesApi, 'items');
  const create = jest.spyOn(financeApi, 'createPurchase');
  beforeEach(() => {
    resetRouterMock();
    setSearchParams({ organizationId: 'o1' });
    get.mockReset().mockResolvedValue(org('OWNER'));
    suppliers.mockReset().mockResolvedValue(page([supplier]));
    items.mockReset().mockResolvedValue(page([item]));
    create.mockReset().mockResolvedValue({ id: 'p1', purchaseNo: 3 } as never);
  });

  it('needs a supplier first, then posts lines with cost, credit and a request id', async () => {
    renderWithProviders(<NewPurchaseScreen />);
    await waitFor(() => expect(screen.getByTestId('purchase-save')).toBeOnTheScreen());
    fireEvent.press(screen.getByTestId('purchase-save'));
    expect(screen.getByText('أضف مورداً أولاً')).toBeOnTheScreen();
    expect(create).not.toHaveBeenCalled();

    fireEvent.press(screen.getByTestId('purchase-supplier'));
    await waitFor(() => expect(screen.getByTestId('pick-supplier-s1')).toBeOnTheScreen());
    fireEvent.press(screen.getByTestId('pick-supplier-s1'));
    fireEvent.press(screen.getByTestId('purchase-add-line'));
    await waitFor(() => expect(screen.getByTestId('pick-item-i1')).toBeOnTheScreen());
    fireEvent.press(screen.getByTestId('pick-item-i1'));
    // The known cost is prefilled; 10 × 3,000.
    fireEvent.changeText(screen.getByTestId('purchase-qty-0'), '10');
    await waitFor(() => expect(screen.getByTestId('purchase-total')).toHaveTextContent(/30,000/));
    fireEvent.changeText(screen.getByTestId('purchase-paid'), '10000');
    await waitFor(() => expect(screen.getByTestId('purchase-debt')).toHaveTextContent(/20,000/));
    fireEvent.press(screen.getByTestId('purchase-save'));
    await waitFor(() => expect(create).toHaveBeenCalled());
    const [orgId, input] = create.mock.calls[0]!;
    expect(orgId).toBe('o1');
    expect(input).toMatchObject({
      supplierId: 's1',
      paidAmount: '10000',
      lines: [{ itemId: 'i1', quantity: 10, unitCost: '3000', batchNo: null, expiryDate: null }],
    });
    expect(input.requestId).toMatch(/^[0-9a-f-]{36}$/);
    await waitFor(() =>
      expect(routerMock.replace).toHaveBeenCalledWith(expect.stringContaining('purchaseId=p1')),
    );
  });

  it('staff without the grant get a locked page', async () => {
    get.mockReset().mockResolvedValue(org('STAFF'));
    renderWithProviders(<NewPurchaseScreen />);
    await waitFor(() => expect(screen.getByText('ليس لديك صلاحية لهذا القسم.')).toBeOnTheScreen());
    expect(suppliers).not.toHaveBeenCalled();
  });
});

describe('ExpensesScreen', () => {
  const get = jest.spyOn(organizationsApi, 'get');
  const list = jest.spyOn(financeApi, 'expenses');
  const create = jest.spyOn(financeApi, 'createExpense');
  beforeEach(() => {
    resetRouterMock();
    setSearchParams({ organizationId: 'o1' });
    get.mockReset().mockResolvedValue(org('OWNER'));
    list.mockReset().mockResolvedValue(
      page(
        [
          {
            id: 'e1',
            expenseDate: '2026-12-02',
            category: 'RENT' as const,
            description: 'إيجار المحل',
            amount: '250000',
            note: null,
            createdByName: 'Owner',
            createdAt: '',
          },
        ],
        '250000',
      ),
    );
    create.mockReset().mockResolvedValue({ id: 'e2' } as never);
  });

  it('shows the total and records a categorised expense', async () => {
    renderWithProviders(<ExpensesScreen />);
    await waitFor(() => expect(screen.getByTestId('expense-e1')).toBeOnTheScreen());
    expect(screen.getByTestId('expenses-total')).toHaveTextContent(/250,000/);
    fireEvent.press(screen.getByTestId('expenses-new'));
    fireEvent.changeText(screen.getByTestId('expense-description'), 'رواتب');
    fireEvent.changeText(screen.getByTestId('expense-amount'), '١٠٠٬٠٠٠');
    fireEvent.press(screen.getByTestId('expense-category-SALARIES'));
    fireEvent.press(screen.getByTestId('expense-save'));
    await waitFor(() => expect(create).toHaveBeenCalled());
    expect(create.mock.calls[0]![1]).toMatchObject({
      category: 'SALARIES',
      description: 'رواتب',
      amount: '100000',
    });
  });
});

describe('ReportsScreen', () => {
  const get = jest.spyOn(organizationsApi, 'get');
  const report = jest.spyOn(financeApi, 'report');
  const data: FinanceReport = {
    from: '2026-12-01',
    to: '2026-12-13',
    receiptsCount: 2,
    salesTotal: '22000',
    salesReturns: '5000',
    netSales: '17000',
    costOfSales: '9000',
    uncostedLines: 1,
    expenses: '3000',
    netProfit: '5000',
    purchasesTotal: '60000',
    purchaseReturns: '0',
    customerDebt: '4000',
    supplierDebt: '40000',
    expensesByCategory: [{ category: 'RENT', amount: '3000' }],
    topItems: [{ name: 'لقاح نيوكاسل', quantity: 3, amount: '15000' }],
  };
  beforeEach(() => {
    resetRouterMock();
    setSearchParams({ organizationId: 'o1' });
    report.mockReset().mockResolvedValue(data);
  });

  it('shows the server figures and refetches per period', async () => {
    get.mockReset().mockResolvedValue(org('OWNER'));
    renderWithProviders(<ReportsScreen />);
    await waitFor(() => expect(screen.getByTestId('report-profit')).toHaveTextContent(/5,000/));
    expect(screen.getByTestId('report-net-sales')).toHaveTextContent(/17,000/);
    expect(screen.getByTestId('report-cost')).toHaveTextContent(/9,000/);
    expect(screen.getByTestId('report-top-0')).toHaveTextContent(/لقاح نيوكاسل/);
    expect(screen.getByText(/سطر مبيع بلا سعر شراء/)).toBeOnTheScreen();
    fireEvent.press(screen.getByTestId('report-period-all'));
    await waitFor(() => expect(report).toHaveBeenLastCalledWith('o1', {}));
  });

  it('is locked for staff', async () => {
    get.mockReset().mockResolvedValue(org('STAFF'));
    renderWithProviders(<ReportsScreen />);
    await waitFor(() => expect(screen.getByText('ليس لديك صلاحية لهذا القسم.')).toBeOnTheScreen());
    expect(report).not.toHaveBeenCalled();
  });
});

describe('AlertsScreen', () => {
  const get = jest.spyOn(organizationsApi, 'get');
  const alerts = jest.spyOn(financeApi, 'alerts');
  beforeEach(() => {
    resetRouterMock();
    setSearchParams({ organizationId: 'o1' });
    get.mockReset().mockResolvedValue(org('STAFF'));
    alerts.mockReset().mockResolvedValue({
      total: 2,
      stock: [
        {
          kind: 'STOCK',
          id: 'i1',
          title: 'لقاح نيوكاسل',
          flags: ['LOW'],
          quantity: 2,
          date: null,
          amount: null,
          overdue: false,
          clientId: null,
          receiptNo: null,
          itemType: 'VACCINE',
        },
      ],
      clientDues: [
        {
          kind: 'CLIENT_DUE',
          id: 'r1',
          title: 'أبو علي',
          flags: ['OVERDUE'],
          quantity: null,
          date: '2026-12-01',
          amount: '5000',
          overdue: true,
          clientId: 'c1',
          receiptNo: 4,
          itemType: null,
        },
      ],
      supplierDues: [],
    });
  });

  it('lists stock and payment-date alerts and opens the receipt', async () => {
    renderWithProviders(<AlertsScreen />);
    await waitFor(() => expect(screen.getByTestId('alert-stock-i1')).toBeOnTheScreen());
    expect(screen.getByText('مخزون منخفض: 2')).toBeOnTheScreen();
    expect(screen.getByText('جميع التنبيهات (2)')).toBeOnTheScreen();
    expect(
      screen.getByText('تنبيهات محلية عند فتح الصفحة، وليست إشعارات هاتفية مجدولة.'),
    ).toBeOnTheScreen();
    fireEvent.press(screen.getByTestId('alert-client-r1'));
    expect(routerMock.push).toHaveBeenCalledWith(expect.stringContaining('receiptId=r1'));
  });

  it('"تحديد كمقروء" / "تحديد الكل كمقروء" update the list and count at once and persist', async () => {
    const base = await alerts.getMockImplementation()!('o1');
    const withKeys = {
      ...base,
      unread: 2,
      stock: base.stock.map((a) => ({ ...a, key: `STOCK:${a.id}`, read: false })),
      clientDues: base.clientDues.map((a) => ({ ...a, key: `CLIENT_DUE:${a.id}`, read: false })),
    };
    alerts.mockReset().mockResolvedValue(withKeys);
    let finish: (v: unknown) => void = () => undefined;
    const mark = jest
      .spyOn(financeApi, 'markAlertsRead')
      .mockReset()
      .mockImplementation(() => new Promise((r) => (finish = r)) as never);
    renderWithProviders(<AlertsScreen />);
    await waitFor(() =>
      expect(screen.getByTestId('alerts-unread')).toHaveTextContent('2 غير مقروء'),
    );

    fireEvent.press(screen.getByTestId('alert-read-STOCK:i1'));
    // Optimistic: before the server answers.
    await waitFor(() =>
      expect(screen.getByTestId('alerts-unread')).toHaveTextContent('1 غير مقروء'),
    );
    expect(screen.queryByTestId('alert-read-STOCK:i1')).toBeNull();
    expect(mark).toHaveBeenCalledWith('o1', ['STOCK:i1']);
    finish({
      ...withKeys,
      unread: 1,
      stock: withKeys.stock.map((a) => ({ ...a, read: true })),
    });

    // "Mark all" waits for the first write to settle (one write at a time).
    await waitFor(() =>
      expect(screen.getByTestId('alerts-read-all')).not.toHaveProp('accessibilityState', {
        disabled: true,
        busy: false,
      }),
    );
    fireEvent.press(screen.getByTestId('alerts-read-all'));
    await waitFor(() =>
      expect(screen.getByTestId('alerts-unread')).toHaveTextContent('كل التنبيهات مقروءة'),
    );
    expect(mark).toHaveBeenLastCalledWith('o1', undefined);
  });

  it('the dashboard strip counts unread alerts, not all of them', async () => {
    const base = await alerts.getMockImplementation()!('o1');
    alerts.mockReset().mockResolvedValue({ ...base, unread: 1 });
    const { unmount } = renderWithProviders(<AlertsStrip organizationId="o1" />);
    await waitFor(() =>
      expect(screen.getByTestId('finance-alerts-strip')).toHaveTextContent(/لديك 1 /),
    );
    unmount();
    alerts.mockReset().mockResolvedValue({ ...base, unread: 0 });
    renderWithProviders(<AlertsStrip organizationId="o1" />);
    await waitFor(() =>
      expect(screen.getByTestId('finance-alerts-strip')).toHaveTextContent(/كل التنبيهات مقروءة/),
    );
  });

  it('two quick marks: the first answer never brings the older count back', async () => {
    const base = await alerts.getMockImplementation()!('o1');
    const state = (stockRead: boolean, dueRead: boolean) => ({
      ...base,
      unread: Number(!stockRead) + Number(!dueRead),
      stock: base.stock.map((a) => ({ ...a, key: 'STOCK:i1', read: stockRead })),
      clientDues: base.clientDues.map((a) => ({ ...a, key: 'CLIENT_DUE:r1', read: dueRead })),
    });
    alerts.mockReset().mockResolvedValue(state(false, false));
    const answers: ((v: unknown) => void)[] = [];
    const mark = jest
      .spyOn(financeApi, 'markAlertsRead')
      .mockReset()
      .mockImplementation(() => new Promise((r) => answers.push(r)) as never);
    renderWithProviders(<AlertsScreen />);
    await waitFor(() => expect(screen.getByTestId('alert-read-STOCK:i1')).toBeOnTheScreen());
    fireEvent.press(screen.getByTestId('alert-read-STOCK:i1'));
    fireEvent.press(screen.getByTestId('alert-read-CLIENT_DUE:r1'));
    const allRead = () =>
      expect(screen.getByTestId('alerts-unread')).toHaveTextContent('كل التنبيهات مقروءة');
    await waitFor(allRead);
    // Saved one at a time.
    expect(mark).toHaveBeenCalledTimes(1);
    answers[0]!(state(true, false));
    await waitFor(() => expect(mark).toHaveBeenCalledTimes(2));
    allRead();
    answers[1]!(state(true, true));
    await waitFor(allRead);
  });
});
