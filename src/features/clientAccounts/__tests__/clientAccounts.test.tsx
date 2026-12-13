import { organizationsApi } from '@/features/organizations/api';
import {
  CLINIC_PERMISSION_GROUPS,
  OFFICE_PERMISSION_GROUPS,
  orgCapabilities,
} from '@/features/organizations/constants';
import { myClinicRelationsApi } from '@/features/clinicClients/api';
import { notificationHref } from '@/features/notifications/constants';
import { fireEvent, renderWithProviders, screen, waitFor } from '@/test-utils/render';
import { resetRouterMock, setSearchParams } from '@/test-utils/routerMock';

import { clientAccountsApi, myClientAccountsApi } from '../api';
import { compareAmounts, groupDigits, normalizeAmount } from '../money';
import OrgClientAccountScreen from '../screens/OrgClientAccountScreen';
import OrgClientLedgerScreen from '../screens/OrgClientLedgerScreen';
import { ViewerDebtScreen, ViewerStatementScreen } from '../screens/ViewerScreens';
import type { AccountEntry, OrgAccount, ViewerAccount } from '../types';

jest.mock('expo-router', () => require('@/test-utils/routerMock').expoRouter);
jest.mock('@/lib/share', () => ({ shareText: jest.fn() }));
jest.mock('expo-print', () => ({ printAsync: jest.fn().mockResolvedValue(undefined) }));

const org = (myRole: string, myPermissions?: string[]) =>
  ({ id: 'o1', type: 'CLINIC', name: 'عيادة الرحمة', myRole, myPermissions }) as never;

const payment: AccountEntry = {
  id: 'p1',
  type: 'PAYMENT',
  effect: 'CREDIT',
  amount: '40000',
  currency: 'IQD',
  entryDate: '2026-11-26',
  dueDate: null,
  description: null,
  internalNote: 'ملاحظة داخلية',
  reversesEntryId: null,
  reversedByEntryId: null,
  createdByName: 'سارة',
  createdAt: '',
};

const account: OrgAccount = {
  clientId: 'b1',
  client: {
    id: 'b1',
    kind: 'BREEDER',
    displayName: 'أبو علي',
    linkStatus: 'UNLINKED',
    archived: false,
  },
  currency: 'IQD',
  totalCharged: '125000',
  totalPaid: '40000',
  totalAdjusted: '0',
  balance: '85000',
  entryCount: 3,
  lastEntryAt: null,
  acceptsCharges: true,
  openCharges: [
    {
      entryId: 'c2',
      entryDate: '2026-11-27',
      description: 'كشف',
      amount: '25000',
      remaining: '25000',
      dueDate: '2026-12-20',
      overdue: false,
    },
    {
      entryId: 'c1',
      entryDate: '2026-11-25',
      description: 'علاج',
      amount: '100000',
      remaining: '60000',
      dueDate: '2026-11-30',
      overdue: true,
    },
  ],
  recentPayments: [payment],
};

describe('money — whole dinars as strings, never floats', () => {
  it('normalizes Arabic digits and separators; rejects non-integers, zero and > 1e9', () => {
    expect(normalizeAmount('١٢٬٥٠٠')).toBe('12500');
    expect(normalizeAmount('1,250,000')).toBe('1250000');
    expect(normalizeAmount('0012')).toBe('12');
    for (const bad of ['', '0', '-5', '12.5', '1e5', 'abc', '1000000001']) {
      expect(normalizeAmount(bad)).toBeNull();
    }
    expect(normalizeAmount('1000000000')).toBe('1000000000');
  });
  it('compares by digits (safe past Number.MAX_SAFE_INTEGER) and groups for display', () => {
    expect(compareAmounts('9', '10')).toBe(-1);
    expect(compareAmounts('90071992547409931', '90071992547409930')).toBe(1);
    expect(compareAmounts('500', '500')).toBe(0);
    expect(groupDigits('1250000')).toBe('1,250,000');
  });
});

describe('capabilities mirror the server grants', () => {
  it('vets and staff collect; reversal is owner-only unless explicitly granted', () => {
    const staff = orgCapabilities('STAFF', false);
    expect(staff).toMatchObject({
      canViewClientAccounts: true,
      canChargeClientAccounts: true,
      canRecordClientPayments: true,
      canReverseClientEntries: false,
      canViewOfficeCustomers: true,
    });
    expect(orgCapabilities('OWNER', false).canReverseClientEntries).toBe(true);
    const sup = orgCapabilities('SUPERVISOR', false);
    expect(sup.canViewClientAccounts).toBe(false);
    const granted = orgCapabilities('SUPERVISOR', false, [
      'client.account.read',
      'client.account.reverse',
    ]);
    expect(granted).toMatchObject({
      canViewClientAccounts: true,
      canReverseClientEntries: true,
      canRecordClientPayments: false,
    });
  });
  it('the supervisor permission picker offers the account keys for clinics and offices', () => {
    const keys = (g: readonly { permissions: readonly string[] }[]) =>
      g.flatMap((x) => [...x.permissions]);
    expect(keys(CLINIC_PERMISSION_GROUPS)).toEqual(
      expect.arrayContaining(['client.account.reverse']),
    );
    expect(keys(OFFICE_PERMISSION_GROUPS)).toEqual(
      expect.arrayContaining(['client.account.payment', 'office.customer.manage']),
    );
  });
  it('a CLIENT_ACCOUNT_UPDATED notification opens the client debt view', () => {
    expect(
      notificationHref({
        type: 'CLIENT_ACCOUNT_UPDATED',
        entityType: 'CLINIC_CLIENT',
        entityId: 'r1',
        data: { relationId: 'r1', organizationId: 'o1' },
      } as never),
    ).toBe('/(app)/my-accounts/r1');
  });
});

describe('OrgClientAccountScreen', () => {
  const get = jest.spyOn(organizationsApi, 'get');
  const getAccount = jest.spyOn(clientAccountsApi, 'account');
  const pay = jest.spyOn(clientAccountsApi, 'pay');
  beforeEach(() => {
    resetRouterMock();
    setSearchParams({ organizationId: 'o1', clientId: 'b1' });
    get.mockReset();
    getAccount.mockReset().mockResolvedValue(account);
    pay.mockReset().mockResolvedValue({ ...payment, id: 'p2' });
  });

  it('shows the totals, unpaid debts (oldest absorbed first) and later payments', async () => {
    get.mockResolvedValue(org('STAFF'));
    renderWithProviders(<OrgClientAccountScreen />);
    await waitFor(() => expect(screen.getByText('85,000 د.ع')).toBeOnTheScreen());
    expect(screen.getByText('125,000 د.ع')).toBeOnTheScreen();
    expect(screen.getByText('60,000 د.ع')).toBeOnTheScreen();
    expect(screen.getByText('الديون غير المسددة بالكامل')).toBeOnTheScreen();
    expect(screen.getByTestId('acc-charge')).toBeOnTheScreen();
  });

  it('refuses an amount above the debt client-side; a valid one posts a string amount with a request id', async () => {
    get.mockResolvedValue(org('STAFF'));
    renderWithProviders(<OrgClientAccountScreen />);
    await waitFor(() => expect(screen.getByTestId('acc-pay')).toBeOnTheScreen());
    fireEvent.press(screen.getByTestId('acc-pay'));
    fireEvent.changeText(screen.getByTestId('payment-amount'), '90000');
    fireEvent.press(screen.getByTestId('payment-save'));
    await waitFor(() =>
      expect(screen.getByText('أدخل مبلغاً موجباً لا يتجاوز الدين الحالي')).toBeOnTheScreen(),
    );
    expect(pay).not.toHaveBeenCalled();
    fireEvent.changeText(screen.getByTestId('payment-amount'), '٤٠٬٠٠٠');
    fireEvent.press(screen.getByTestId('payment-save'));
    await waitFor(() => expect(pay).toHaveBeenCalled());
    const [, clientId, input] = pay.mock.calls[0]!;
    expect(clientId).toBe('b1');
    expect(input.amount).toBe('40000');
    expect(typeof input.amount).toBe('string');
    expect(input.requestId).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('a read-only grant sees the account but no posting buttons', async () => {
    get.mockResolvedValue(org('SUPERVISOR', ['client.account.read']));
    renderWithProviders(<OrgClientAccountScreen />);
    await waitFor(() => expect(screen.getByText('85,000 د.ع')).toBeOnTheScreen());
    expect(screen.queryByTestId('acc-pay')).toBeNull();
    expect(screen.queryByTestId('acc-charge')).toBeNull();
  });

  it('no account permission → no data request at all', async () => {
    get.mockResolvedValue(org('SUPERVISOR', []));
    renderWithProviders(<OrgClientAccountScreen />);
    await waitFor(() =>
      expect(screen.getByText('ليس لديك صلاحية عرض الحسابات.')).toBeOnTheScreen(),
    );
    expect(getAccount).not.toHaveBeenCalled();
  });
});

describe('OrgClientLedgerScreen — corrections are reversals', () => {
  const get = jest.spyOn(organizationsApi, 'get');
  const entries = jest.spyOn(clientAccountsApi, 'entries');
  beforeEach(() => {
    resetRouterMock();
    setSearchParams({ organizationId: 'o1', clientId: 'b1' });
    entries.mockReset().mockResolvedValue({
      items: [payment],
      meta: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
    });
  });
  it('staff see the history but no reverse action; the owner can reverse', async () => {
    get.mockReset().mockResolvedValue(org('STAFF'));
    const { unmount } = renderWithProviders(<OrgClientLedgerScreen />);
    await waitFor(() => expect(screen.getByTestId('entry-p1')).toBeOnTheScreen());
    expect(screen.queryByTestId('reverse-p1')).toBeNull();
    unmount();
    get.mockReset().mockResolvedValue(org('OWNER'));
    renderWithProviders(<OrgClientLedgerScreen />);
    await waitFor(() => expect(screen.getByTestId('reverse-p1')).toBeOnTheScreen());
  });
});

describe('ViewerDebtScreen — the client view', () => {
  const rel = jest.spyOn(myClinicRelationsApi, 'get');
  const mine = jest.spyOn(myClientAccountsApi, 'account');
  const read = jest.spyOn(myClientAccountsApi, 'markRead');
  const viewer: ViewerAccount = {
    relationId: 'r1',
    currency: 'IQD',
    totalCharged: '125000',
    totalPaid: '95000',
    totalAdjusted: '0',
    balance: '30000',
    entryCount: 3,
    lastEntryAt: null,
    openingBalance: '0',
    openCharges: [],
    recentPayments: [
      {
        id: 'p1',
        type: 'PAYMENT',
        effect: 'CREDIT',
        amount: '20000',
        currency: 'IQD',
        entryDate: '2026-11-30',
        dueDate: null,
        description: null,
        reversesEntryId: null,
        reversed: false,
        createdAt: '',
      },
    ],
    unread: 2,
  };
  beforeEach(() => {
    resetRouterMock();
    setSearchParams({ relationId: 'r1' });
    rel.mockReset().mockResolvedValue({
      relationId: 'r1',
      kind: 'CUSTOMER',
      linkStatus: 'LINKED',
      clinic: {
        id: 'o1',
        name: 'مكتب الرحمة',
        address: null,
        phone: null,
        logoUrl: null,
        type: 'VETERINARY_OFFICE',
      },
      farm: null,
      sections: [],
      requestedAt: null,
      leftAt: null,
      previous: false,
    });
    mine.mockReset();
    read.mockReset().mockResolvedValue({ ok: true });
  });
  it('shows the office card totals and clears the unread badge', async () => {
    mine.mockResolvedValue(viewer);
    renderWithProviders(<ViewerDebtScreen />);
    await waitFor(() => expect(screen.getByText('30,000 د.ع')).toBeOnTheScreen());
    expect(screen.getByText('مكتب الرحمة')).toBeOnTheScreen();
    expect(screen.getByText('20,000 د.ع')).toBeOnTheScreen();
    await waitFor(() => expect(read).toHaveBeenCalledWith('r1'));
  });
  it('an unshared / ended relationship is a dead end, not an error', async () => {
    const { ApiError } = jest.requireActual('@/services/api');
    mine.mockRejectedValue(new ApiError({ status: 404, code: 'NOT_FOUND', message: 'x' }));
    renderWithProviders(<ViewerDebtScreen />);
    await waitFor(() => expect(screen.getByText('هذا القسم غير متاح حالياً.')).toBeOnTheScreen());
  });
});

describe('statement share', () => {
  it('a device / browser without sharing shows a message instead of crashing', async () => {
    const { shareText } = jest.requireMock('@/lib/share') as { shareText: jest.Mock };
    shareText.mockResolvedValue('unavailable');
    setSearchParams({ relationId: 'r1' });
    jest.spyOn(myClinicRelationsApi, 'get').mockRejectedValue(new Error('x'));
    jest.spyOn(myClientAccountsApi, 'statement').mockResolvedValue({
      currency: 'IQD',
      from: null,
      to: null,
      openingBalance: '0',
      closingBalance: '5000',
      currentBalance: '5000',
      rows: [],
      truncated: false,
    });
    renderWithProviders(<ViewerStatementScreen />);
    await waitFor(() => expect(screen.getByTestId('st-share')).toBeOnTheScreen());
    fireEvent.press(screen.getByTestId('st-share'));
    await waitFor(() => expect(shareText).toHaveBeenCalled());
    await waitFor(() =>
      expect(screen.getByText('المشاركة غير مدعومة في هذا المتصفح')).toBeOnTheScreen(),
    );
  });
});

// ---------------------------------------------------------------------------
// Design pass: due dates, adjustments, ledger filters, print, ID linking.
// ---------------------------------------------------------------------------

describe('due dates and overdue', () => {
  const get = jest.spyOn(organizationsApi, 'get');
  const getAccount = jest.spyOn(clientAccountsApi, 'account');
  const charge = jest.spyOn(clientAccountsApi, 'charge');
  beforeEach(() => {
    resetRouterMock();
    setSearchParams({ organizationId: 'o1', clientId: 'b1' });
    get.mockReset().mockResolvedValue(org('STAFF'));
    getAccount.mockReset().mockResolvedValue(account);
    charge.mockReset().mockResolvedValue({ ...payment, id: 'c9', type: 'CHARGE', effect: 'DEBIT' });
  });

  it('an overdue debt is tagged and dated; a future one shows its due date', async () => {
    renderWithProviders(<OrgClientAccountScreen />);
    await waitFor(() => expect(screen.getByTestId('open-c1')).toBeOnTheScreen());
    expect(screen.getByText('متأخر')).toBeOnTheScreen();
    expect(screen.getByText(/متأخر منذ 2026-11-30/)).toBeOnTheScreen();
    expect(screen.getByText(/موعد التسديد • 2026-12-20/)).toBeOnTheScreen();
  });

  it('a due date before the debt date is refused client-side; a valid one is posted', async () => {
    renderWithProviders(<OrgClientAccountScreen />);
    await waitFor(() => expect(screen.getByTestId('acc-charge')).toBeOnTheScreen());
    fireEvent.press(screen.getByTestId('acc-charge'));
    fireEvent.changeText(screen.getByTestId('charge-description'), 'علاج');
    fireEvent.changeText(screen.getByTestId('charge-amount'), '15000');
    fireEvent.changeText(screen.getByTestId('charge-due'), '2000-1-1');
    expect(screen.getByText('موعد التسديد لا يمكن أن يسبق تاريخ الدين')).toBeOnTheScreen();
    fireEvent.press(screen.getByTestId('charge-save'));
    expect(charge).not.toHaveBeenCalled();
    fireEvent.changeText(screen.getByTestId('charge-due'), '2099-1-5');
    fireEvent.press(screen.getByTestId('charge-save'));
    await waitFor(() => expect(charge).toHaveBeenCalled());
    const [, , input] = charge.mock.calls[0]!;
    expect(input).toMatchObject({ amount: '15000', dueDate: '2099-1-5', description: 'علاج' });
  });

  it('notifications: the client opens their debts, staff open that client account', () => {
    expect(
      notificationHref({
        type: 'CLIENT_ACCOUNT_DUE',
        entityType: 'CLINIC_CLIENT',
        entityId: 'r1',
        data: { relationId: 'r1', organizationId: 'o1' },
      } as never),
    ).toBe('/(app)/my-accounts/r1');
    expect(
      notificationHref({
        type: 'CLIENT_ACCOUNT_DUE_ORG',
        entityType: 'CLINIC_CLIENT',
        entityId: 'b1',
        data: { organizationId: 'o1', clientId: 'b1', dueDate: '2026-12-13' },
      } as never),
    ).toContain('/org-accounts/o1/b1');
  });
});

describe('adjustments (discount / write-off)', () => {
  const get = jest.spyOn(organizationsApi, 'get');
  const getAccount = jest.spyOn(clientAccountsApi, 'account');
  const adjust = jest.spyOn(clientAccountsApi, 'adjust');
  beforeEach(() => {
    resetRouterMock();
    setSearchParams({ organizationId: 'o1', clientId: 'b1' });
    getAccount.mockReset().mockResolvedValue({
      ...account,
      totalAdjusted: '5000',
      recentPayments: [
        payment,
        { ...payment, id: 'a1', type: 'ADJUSTMENT', amount: '5000', description: 'خصم' },
      ],
    });
    adjust.mockReset().mockResolvedValue({ ...payment, id: 'a2', type: 'ADJUSTMENT' });
  });

  it('staff cannot adjust; the totals show adjustments apart from money paid', async () => {
    get.mockReset().mockResolvedValue(org('STAFF'));
    renderWithProviders(<OrgClientAccountScreen />);
    await waitFor(() => expect(screen.getByTestId('acc-adjusted')).toBeOnTheScreen());
    expect(screen.getByTestId('acc-paid')).toHaveTextContent('40,000 د.ع');
    expect(screen.getByTestId('acc-adjusted')).toHaveTextContent('5,000 د.ع');
    expect(screen.getByTestId('credit-a1')).toBeOnTheScreen();
    expect(screen.queryByTestId('acc-adjust')).toBeNull();
  });

  it('the owner adjusts with a required reason, within the debt', async () => {
    get.mockReset().mockResolvedValue(org('OWNER'));
    renderWithProviders(<OrgClientAccountScreen />);
    await waitFor(() => expect(screen.getByTestId('acc-adjust')).toBeOnTheScreen());
    fireEvent.press(screen.getByTestId('acc-adjust'));
    fireEvent.changeText(screen.getByTestId('adjust-amount'), '90000');
    fireEvent.press(screen.getByTestId('adjust-save'));
    await waitFor(() =>
      expect(
        screen.getAllByText('أدخل مبلغاً موجباً لا يتجاوز الدين الحالي').length,
      ).toBeGreaterThan(0),
    );
    expect(screen.getByText('هذا الحقل مطلوب')).toBeOnTheScreen();
    expect(adjust).not.toHaveBeenCalled();
    fireEvent.changeText(screen.getByTestId('adjust-amount'), '5000');
    fireEvent.changeText(screen.getByTestId('adjust-reason'), 'تسوية نهاية الموسم');
    fireEvent.press(screen.getByTestId('adjust-save'));
    await waitFor(() => expect(adjust).toHaveBeenCalled());
    const [, clientId, input] = adjust.mock.calls[0]!;
    expect(clientId).toBe('b1');
    expect(input).toMatchObject({ amount: '5000', reason: 'تسوية نهاية الموسم' });
    expect(input.requestId).toMatch(/^[0-9a-f-]{36}$/);
  });
});

describe('ledger filters', () => {
  const get = jest.spyOn(organizationsApi, 'get');
  const entries = jest.spyOn(clientAccountsApi, 'entries');
  beforeEach(() => {
    resetRouterMock();
    setSearchParams({ organizationId: 'o1', clientId: 'b1' });
    get.mockReset().mockResolvedValue(org('STAFF'));
    entries.mockReset().mockResolvedValue({
      items: [payment],
      meta: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
    });
  });
  it('type and overdue chips go to the server as filters', async () => {
    renderWithProviders(<OrgClientLedgerScreen />);
    await waitFor(() => expect(screen.getByTestId('entry-p1')).toBeOnTheScreen());
    fireEvent.press(screen.getByTestId('ledger-filter-ADJUSTMENT'));
    await waitFor(() =>
      expect(entries).toHaveBeenLastCalledWith(
        'o1',
        'b1',
        expect.objectContaining({ type: 'ADJUSTMENT' }),
      ),
    );
    fireEvent.press(screen.getByTestId('ledger-filter-overdue'));
    await waitFor(() =>
      expect(entries).toHaveBeenLastCalledWith(
        'o1',
        'b1',
        expect.objectContaining({ overdue: true, type: undefined }),
      ),
    );
    fireEvent.press(screen.getByTestId('ledger-clear'));
    await waitFor(() =>
      expect(entries).toHaveBeenLastCalledWith(
        'o1',
        'b1',
        expect.objectContaining({ overdue: undefined, type: undefined }),
      ),
    );
  });
});

describe('statement print / PDF', () => {
  it('prints the statement with user text escaped', async () => {
    const Print = jest.requireMock('expo-print') as { printAsync: jest.Mock };
    Print.printAsync.mockClear();
    resetRouterMock();
    setSearchParams({ relationId: 'r1' });
    jest.spyOn(myClinicRelationsApi, 'get').mockRejectedValue(new Error('x'));
    jest.spyOn(myClientAccountsApi, 'statement').mockResolvedValue({
      currency: 'IQD',
      from: null,
      to: null,
      openingBalance: '0',
      closingBalance: '5000',
      currentBalance: '5000',
      rows: [
        {
          entryId: 'c1',
          entryDate: '2026-11-25',
          type: 'CHARGE',
          description: '<b>وصل</b>',
          dueDate: null,
          reversesEntryId: null,
          debit: '5000',
          credit: '0',
          balance: '5000',
        },
      ],
      truncated: false,
    });
    renderWithProviders(<ViewerStatementScreen />);
    await waitFor(() => expect(screen.getByTestId('st-row-c1')).toBeOnTheScreen());
    fireEvent.press(screen.getByTestId('st-print'));
    await waitFor(() => expect(Print.printAsync).toHaveBeenCalled());
    const html = (Print.printAsync.mock.calls[0]![0] as { html: string }).html;
    expect(html).toContain('&lt;b&gt;وصل&lt;/b&gt;');
    expect(html).not.toContain('<b>وصل</b>');
    expect(html).toContain('dir="rtl"');
    expect(html).toContain('5,000 د.ع');
  });
});
