import { blankDoseRule, computeDose, type DoseRule } from '@/features/doseCalculator/dose';
import { canOpenOfficeSection } from '@/features/officeCustomers';
import { officeCustomersApi } from '@/features/officeCustomers/api';
import { organizationsApi } from '@/features/organizations/api';
import {
  CLINIC_PERMISSION_GROUPS,
  OFFICE_PERMISSION_GROUPS,
  orgCapabilities,
} from '@/features/organizations/constants';
import { salesApi } from '@/features/sales/api';
import ItemFormScreen from '@/features/sales/screens/ItemFormScreen';
import type { InventoryItem, InventoryItemDetail } from '@/features/sales/types';
import { fireEvent, renderWithProviders, screen, waitFor } from '@/test-utils/render';
import { resetRouterMock, routerMock, setSearchParams } from '@/test-utils/routerMock';

import { orgToolsApi } from '../api';
import { normalizeTime } from '../components/EntryFormSheet';
import ActivityScreen from '../screens/ActivityScreen';
import DoseCalculatorScreen from '../screens/DoseCalculatorScreen';
import JournalScreen from '../screens/JournalScreen';
import OfficeCustomerEntriesScreen from '../screens/OfficeCustomerEntriesScreen';
import ReceiptSettingsScreen, { templateOf } from '../screens/ReceiptSettingsScreen';
import type { ReceiptTheme } from '../types';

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

const page = <T,>(items: T[], extra: Record<string, unknown> = {}) => ({
  items,
  meta: { page: 1, pageSize: 20, total: items.length, totalPages: 1, ...extra },
});

const rule: DoseRule = {
  ...blankDoseRule(),
  species: 'SHEEP',
  route: 'IM',
  indication: 'التهاب رئوي',
  dose: '10',
  unit: 'mg/kg',
  basis: 'PER_DOSE',
  source: 'نشرة المنتج',
  reviewed: true,
};

const drug = {
  id: 'i1',
  name: 'أوكسي تتراسايكلين',
  itemType: 'VET_DRUG',
  unit: 'قنينة',
  activeIngredient: 'Oxytetracycline',
  dose: {
    concentration: '50',
    concUnit: 'mg/ml',
    rules: [{ ...rule, issue: null, usable: true }],
  },
  totalQuantity: 6,
  batchCount: 1,
  nearestExpiry: '2027-05-01',
} as unknown as InventoryItem;

const drugDetail = {
  ...drug,
  version: 1,
  batches: [
    {
      id: 'b1',
      batchNo: 'L-7',
      expiryDate: '2027-05-01',
      quantity: 6,
      expired: false,
      expiringSoon: false,
    },
  ],
} as unknown as InventoryItemDetail;

const theme: ReceiptTheme = {
  template: 'DEFAULT',
  lineColor: '#15727f',
  secondaryColor: '#7b867f',
  softColor: '#e1f6f7',
  bgColor: '#fffdf7',
  logoUrl: null,
  hasCustomLogo: false,
};

describe('Slice C capabilities and helpers', () => {
  it('activity and receipt settings stay with the owner unless granted', () => {
    for (const role of ['STAFF', 'VETERINARIAN', 'SUPERVISOR']) {
      expect(orgCapabilities(role, false)).toMatchObject({
        canViewActivity: false,
        canManageReceiptSettings: false,
      });
    }
    expect(orgCapabilities('OWNER', false)).toMatchObject({
      canViewActivity: true,
      canManageReceiptSettings: true,
    });
    expect(orgCapabilities('SUPERVISOR', false, ['org.activity.read']).canViewActivity).toBe(true);
    const keys = (g: readonly { permissions: readonly string[] }[]) =>
      g.flatMap((x) => [...x.permissions]);
    for (const groups of [CLINIC_PERMISSION_GROUPS, OFFICE_PERMISSION_GROUPS]) {
      expect(keys(groups)).toEqual(
        expect.arrayContaining(['org.activity.read', 'receipt.settings.manage']),
      );
    }
  });

  it('office customers get the dates and notes sections', () => {
    const caps = { canViewAccounts: false, canPay: false };
    expect(canOpenOfficeSection('appoint', caps)).toBe(true);
    expect(canOpenOfficeSection('notes', caps)).toBe(true);
    expect(canOpenOfficeSection('vacc', caps)).toBe(false);
  });

  it('matches a preset only when all four colours match', () => {
    expect(templateOf(theme)).toBe('DEFAULT');
    expect(
      templateOf({
        lineColor: '#9B5363',
        secondaryColor: '#45576c',
        softColor: '#f8ecef',
        bgColor: '#fffafb',
      }),
    ).toBe('ROSE');
    expect(templateOf({ ...theme, bgColor: '#ffffff' })).toBe('CUSTOM');
  });

  it('normalises a typed time', () => {
    expect(normalizeTime('9:5')).toBe('09:05');
    expect(normalizeTime(' 14:30 ')).toBe('14:30');
    expect(normalizeTime('abc')).toBe('abc');
  });

  it('computes the same arithmetic the server re-checks', () => {
    const profile = {
      itemType: 'VET_DRUG',
      activeIngredient: 'X',
      concentration: '50',
      concUnit: 'mg/ml' as const,
    };
    const r = computeDose(profile, rule, { weight: '25' }, 'INDIVIDUAL');
    expect(r).toMatchObject({ amount: 5, output: 'ml', group: false });
  });
});

describe('DoseCalculatorScreen', () => {
  const get = jest.spyOn(organizationsApi, 'get');
  const items = jest.spyOn(salesApi, 'items');
  const item = jest.spyOn(salesApi, 'item');
  const save = jest.spyOn(orgToolsApi, 'saveCalculation');
  const history = jest.spyOn(orgToolsApi, 'calculations');
  beforeEach(() => {
    resetRouterMock();
    setSearchParams({ organizationId: 'o1' });
    get.mockReset().mockResolvedValue(org('OWNER'));
    items.mockReset().mockResolvedValue(page([drug]) as never);
    item.mockReset().mockResolvedValue(drugDetail);
    save.mockReset().mockResolvedValue({ id: 'c1' } as never);
    history.mockReset().mockResolvedValue(page([]) as never);
  });

  it('calculates from the recorded regimen and saves with a request id', async () => {
    renderWithProviders(<DoseCalculatorScreen />);
    await waitFor(() => expect(screen.getByText('اختر المادة')).toBeOnTheScreen());
    fireEvent.press(screen.getByText('اختر المادة'));
    fireEvent.press(await screen.findByText('أوكسي تتراسايكلين'));
    fireEvent.press(await screen.findByText('اختر نوع الحيوان'));
    fireEvent.press(await screen.findByText('أغنام'));
    fireEvent.press(await screen.findByText('اختر نظام الجرعة'));
    fireEvent.press(await screen.findByText(/التهاب رئوي/));
    fireEvent.changeText(await screen.findByTestId('dose-input-weight'), '25');
    await waitFor(() => expect(screen.getByTestId('dose-result-amount')).toHaveTextContent(/^5 /));
    fireEvent.press(screen.getByTestId('dose-save'));
    await waitFor(() => expect(save).toHaveBeenCalled());
    const [orgId, input] = save.mock.calls[0]!;
    expect(orgId).toBe('o1');
    expect(input).toMatchObject({
      itemId: 'i1',
      batchId: 'b1',
      mode: 'INDIVIDUAL',
      ruleIndex: 0,
      inputs: { count: null, weight: '25', water: null, feed: null },
    });
    expect(input.clientRequestId).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('dilution is plain C1·V1 = C2·V2', async () => {
    renderWithProviders(<DoseCalculatorScreen />);
    fireEvent.press(await screen.findByTestId('dose-tab-DILUTION'));
    fireEvent.changeText(screen.getByTestId('dil-c1'), '100');
    fireEvent.changeText(screen.getByTestId('dil-c2'), '10');
    fireEvent.changeText(screen.getByTestId('dil-v2'), '50');
    expect(await screen.findByText('5 مل')).toBeOnTheScreen();
    expect(screen.getByText('45 مل')).toBeOnTheScreen();
    fireEvent.changeText(screen.getByTestId('dil-c2'), '200');
    expect(await screen.findByTestId('dil-issue')).toBeOnTheScreen();
  });

  it('offices have no dose calculator (V47)', async () => {
    get.mockReset().mockResolvedValue(org('OWNER', undefined, 'VETERINARY_OFFICE'));
    renderWithProviders(<DoseCalculatorScreen />);
    await waitFor(() => expect(screen.getByText('لا تملك صلاحية لهذا القسم.')).toBeOnTheScreen());
    expect(items).not.toHaveBeenCalled();
  });
});

describe('Item form dose profile', () => {
  const get = jest.spyOn(organizationsApi, 'get');
  const create = jest.spyOn(salesApi, 'createItem');
  beforeEach(() => {
    resetRouterMock();
    setSearchParams({ organizationId: 'o1' });
    create.mockReset().mockResolvedValue({ id: 'i9' } as never);
  });

  it('clinics record a regimen and send the profile', async () => {
    get.mockReset().mockResolvedValue(org('OWNER'));
    renderWithProviders(<ItemFormScreen />);
    fireEvent.press(await screen.findByTestId('item-type-VET_DRUG'));
    expect(await screen.findByTestId('dose-profile')).toBeOnTheScreen();
    fireEvent.changeText(screen.getByTestId('item-name'), 'إنروفلوكساسين');
    fireEvent.changeText(screen.getByTestId('item-unit'), 'قنينة');
    fireEvent.changeText(screen.getByTestId('item-price'), '5000');
    fireEvent.changeText(screen.getByTestId('dose-conc'), '100');
    fireEvent.press(screen.getByTestId('dose-rule-add'));
    fireEvent.changeText(screen.getByTestId('dose-rule-dose-0'), '5');
    // Incomplete regimens are saved as drafts but flagged.
    expect(screen.getByTestId('dose-rule-issue-0')).toBeOnTheScreen();
    fireEvent.press(screen.getByTestId('item-save'));
    await waitFor(() => expect(create).toHaveBeenCalled());
    expect(create.mock.calls[0]![1].dose).toMatchObject({
      concentration: '100',
      concUnit: null,
      rules: [{ dose: '5', reviewed: false }],
    });
  });

  it('offices neither see nor send a dose profile', async () => {
    get.mockReset().mockResolvedValue(org('OWNER', undefined, 'VETERINARY_OFFICE'));
    renderWithProviders(<ItemFormScreen />);
    fireEvent.press(await screen.findByTestId('item-type-VET_DRUG'));
    expect(screen.queryByTestId('dose-profile')).toBeNull();
    fireEvent.changeText(screen.getByTestId('item-name'), 'دواء');
    fireEvent.changeText(screen.getByTestId('item-unit'), 'علبة');
    fireEvent.changeText(screen.getByTestId('item-price'), '1000');
    fireEvent.press(screen.getByTestId('item-save'));
    await waitFor(() => expect(create).toHaveBeenCalled());
    expect(create.mock.calls[0]![1].dose).toBeUndefined();
  });
});

describe('ActivityScreen', () => {
  const get = jest.spyOn(organizationsApi, 'get');
  const list = jest.spyOn(orgToolsApi, 'activity');
  beforeEach(() => {
    resetRouterMock();
    setSearchParams({ organizationId: 'o1' });
    list.mockReset().mockResolvedValue({
      items: [
        {
          id: 'a1',
          action: 'INVENTORY_ITEM_CREATED',
          actorUserId: 'u2',
          actorName: 'سارة',
          actorIsOwner: false,
          subject: 'لقاح نيوكاسل',
          details: {},
          createdAt: '2026-12-13T09:00:00Z',
        },
      ],
      meta: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
      extra: { actors: [{ userId: 'u2', name: 'سارة', isOwner: false }] },
    } as never);
  });

  it('lists who did what and filters by person', async () => {
    get.mockReset().mockResolvedValue(org('OWNER'));
    renderWithProviders(<ActivityScreen />);
    expect(await screen.findByText('إضافة مادة')).toBeOnTheScreen();
    expect(screen.getByText(/لقاح نيوكاسل/)).toBeOnTheScreen();
    fireEvent.press(screen.getByTestId('activity-actor-u2'));
    await waitFor(() =>
      expect(list).toHaveBeenLastCalledWith('o1', expect.objectContaining({ actorUserId: 'u2' })),
    );
  });

  it('staff without the grant get a locked page', async () => {
    get.mockReset().mockResolvedValue(org('STAFF'));
    renderWithProviders(<ActivityScreen />);
    await waitFor(() => expect(screen.getByText('لا تملك صلاحية لهذا القسم.')).toBeOnTheScreen());
    expect(list).not.toHaveBeenCalled();
  });
});

describe('ReceiptSettingsScreen', () => {
  const get = jest.spyOn(organizationsApi, 'get');
  const read = jest.spyOn(orgToolsApi, 'receiptSettings');
  const save = jest.spyOn(orgToolsApi, 'saveReceiptSettings');
  beforeEach(() => {
    resetRouterMock();
    setSearchParams({ organizationId: 'o1' });
    get.mockReset().mockResolvedValue(org('OWNER', undefined, 'VETERINARY_OFFICE'));
    read.mockReset().mockResolvedValue(theme);
    save.mockReset().mockResolvedValue({ ...theme, template: 'ROSE' });
  });

  it('applies a preset and saves its four colours', async () => {
    renderWithProviders(<ReceiptSettingsScreen />);
    fireEvent.press(await screen.findByTestId('receipt-template-ROSE'));
    expect(screen.getByTestId('receipt-preview')).toBeOnTheScreen();
    fireEvent.press(screen.getByTestId('receipt-save'));
    await waitFor(() => expect(save).toHaveBeenCalled());
    expect(save.mock.calls[0]![1]).toEqual({
      template: 'ROSE',
      lineColor: '#9b5363',
      secondaryColor: '#45576c',
      softColor: '#f8ecef',
      bgColor: '#fffafb',
      currency: 'IQD',
    });
  });

  it('"عملة الوصل": the chosen currency is saved and the preview total shows its unit', async () => {
    renderWithProviders(<ReceiptSettingsScreen />);
    fireEvent.press(await screen.findByTestId('receipt-currency-USD'));
    expect(screen.getByText('المجموع فقط ($)')).toBeOnTheScreen();
    fireEvent.press(screen.getByTestId('receipt-currency-NONE'));
    expect(screen.getByText('المجموع فقط')).toBeOnTheScreen();
    fireEvent.press(screen.getByTestId('receipt-save'));
    await waitFor(() => expect(save).toHaveBeenCalled());
    expect(save.mock.calls[0]![1]).toMatchObject({ currency: 'NONE' });
  });

  it('refuses a colour that is not #RRGGBB', async () => {
    renderWithProviders(<ReceiptSettingsScreen />);
    fireEvent.changeText(await screen.findByTestId('receipt-color-lineColor'), 'red');
    expect(screen.getAllByText(/RRGGBB/).length).toBeGreaterThan(0);
    fireEvent.press(screen.getByTestId('receipt-save'));
    expect(save).not.toHaveBeenCalled();
  });
});

describe('JournalScreen', () => {
  const get = jest.spyOn(organizationsApi, 'get');
  const list = jest.spyOn(orgToolsApi, 'journal');
  beforeEach(() => {
    resetRouterMock();
    setSearchParams({ organizationId: 'o1' });
    get.mockReset().mockResolvedValue(org('OWNER', undefined, 'VETERINARY_OFFICE'));
    list.mockReset().mockResolvedValue({
      items: [
        {
          kind: 'SALE',
          id: 'r1',
          date: '2026-12-13',
          number: 12,
          party: 'أحمد',
          description: null,
          amount: '50000',
          refId: null,
          reversed: false,
          createdByName: 'Owner',
          createdAt: '2026-12-13T09:00:00Z',
        },
      ],
      meta: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
      extra: { kinds: ['SALE', 'CLIENT_PAYMENT', 'EXPENSE'] },
    } as never);
  });

  it('lists money movements and opens the receipt', async () => {
    renderWithProviders(<JournalScreen />);
    fireEvent.press(await screen.findByTestId('journal-SALE-r1'));
    expect(routerMock.push).toHaveBeenCalledWith(expect.stringContaining('receipt'));
    fireEvent.press(screen.getByTestId('journal-kind-EXPENSE'));
    await waitFor(() =>
      expect(list).toHaveBeenLastCalledWith('o1', expect.objectContaining({ kind: 'EXPENSE' })),
    );
  });
});

describe('OfficeCustomerEntriesScreen', () => {
  const get = jest.spyOn(organizationsApi, 'get');
  const customer = jest.spyOn(officeCustomersApi, 'get');
  const list = jest.spyOn(orgToolsApi, 'entries');
  const create = jest.spyOn(orgToolsApi, 'createEntry');
  beforeEach(() => {
    resetRouterMock();
    setSearchParams({ organizationId: 'o1', clientId: 'c1', kind: 'DATE' });
    get.mockReset().mockResolvedValue(org('OWNER', undefined, 'VETERINARY_OFFICE'));
    customer
      .mockReset()
      .mockResolvedValue({ id: 'c1', displayName: 'أحمد', archivedAt: null } as never);
    list.mockReset().mockResolvedValue([]);
    create.mockReset().mockResolvedValue({ id: 'e1' } as never);
  });

  it('adds an appointment and refuses a reminder after it', async () => {
    renderWithProviders(<OfficeCustomerEntriesScreen />);
    fireEvent.press(await screen.findByTestId('entry-add'));
    fireEvent.changeText(screen.getByTestId('entry-title'), 'تلقيح القطيع');
    const dates = screen.getAllByPlaceholderText('2026-9-1');
    fireEvent.changeText(dates[0]!, '2026-12-20');
    fireEvent.changeText(dates[1]!, '2026-12-22');
    fireEvent.changeText(screen.getByTestId('entry-time'), '9:30');
    fireEvent.press(screen.getByTestId('entry-save'));
    expect(screen.getByText('تاريخ التذكير يجب ألا يتجاوز الموعد.')).toBeOnTheScreen();
    expect(create).not.toHaveBeenCalled();
    fireEvent.changeText(dates[1]!, '2026-12-19');
    fireEvent.press(screen.getByTestId('entry-save'));
    await waitFor(() => expect(create).toHaveBeenCalled());
    expect(create.mock.calls[0]!.slice(1)).toEqual([
      'c1',
      {
        kind: 'DATE',
        quick: false,
        title: 'تلقيح القطيع',
        details: null,
        date: '2026-12-20',
        time: '09:30',
        reminderDate: '2026-12-19',
      },
    ]);
  });

  it('an archived customer gets no new appointment', async () => {
    customer.mockReset().mockResolvedValue({
      id: 'c1',
      displayName: 'أحمد',
      archivedAt: '2026-12-01T00:00:00Z',
    } as never);
    renderWithProviders(<OfficeCustomerEntriesScreen />);
    expect(await screen.findByText('استعد الزبون قبل تسجيل موعد جديد')).toBeOnTheScreen();
    expect(screen.queryByTestId('entry-add')).toBeNull();
  });
});
