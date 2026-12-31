import { organizationsApi } from '@/features/organizations/api';
import {
  CLINIC_PERMISSION_GROUPS,
  OFFICE_PERMISSION_GROUPS,
  orgCapabilities,
} from '@/features/organizations/constants';
import { fireEvent, renderWithProviders, screen, waitFor } from '@/test-utils/render';
import { resetRouterMock, routerMock, setSearchParams } from '@/test-utils/routerMock';

import { salesApi } from '../api';
import { lineTotal, minusFloor, normalizePrice, parseCount, parseQty, sumAmounts } from '../money';
import { receiptHtml } from '../receiptPrint';
import InventoryListScreen from '../screens/InventoryListScreen';
import NewSaleScreen from '../screens/NewSaleScreen';
import ReceiptScreen from '../screens/ReceiptScreen';
import type { InventoryItem, Receipt, SellableItem } from '../types';

jest.mock('expo-router', () => require('@/test-utils/routerMock').expoRouter);
jest.mock('expo-print', () => ({ printAsync: jest.fn().mockResolvedValue(undefined) }));
jest.mock('expo-camera', () => ({
  CameraView: () => null,
  useCameraPermissions: () => [{ granted: true }, jest.fn()],
}));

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

const item: InventoryItem = {
  id: 'i1',
  name: 'أوكسي تتراسايكلين',
  itemType: 'VET_DRUG',
  unit: 'علبة',
  barcode: '6291001',
  salePrice: '12500',
  purchasePrice: null,
  lowStockThreshold: null,
  activeIngredient: null,
  company: 'Vetco',
  concentration: null,
  packageSize: null,
  notes: null,
  imageUrl: null,
  archived: false,
  totalQuantity: 8,
  batchCount: 2,
  nearestExpiry: '2027-01-10',
  expiredQuantity: 0,
  lowStock: false,
  outOfStock: false,
  expiringSoon: false,
  version: 1,
  createdAt: '',
  updatedAt: '',
};
const sellable: SellableItem = {
  ...item,
  batches: [
    {
      id: 'b1',
      batchNo: 'A1',
      expiryDate: '2027-01-10',
      quantity: 3,
      expired: false,
      expiringSoon: false,
    },
    {
      id: 'b2',
      batchNo: 'A2',
      expiryDate: '2027-06-01',
      quantity: 5,
      expired: false,
      expiringSoon: false,
    },
  ],
};

describe('sales money — whole dinars, no floats', () => {
  it('accepts a 0 price and Arabic digits; quantities are positive integers', () => {
    expect(normalizePrice('0')).toBe('0');
    expect(normalizePrice('١٢٬٥٠٠')).toBe('12500');
    expect(normalizePrice('12.5')).toBeNull();
    expect(normalizePrice('')).toBeNull();
    expect(parseQty('3')).toBe(3);
    expect(parseQty('0')).toBeNull();
    expect(parseQty('1.5')).toBeNull();
    expect(parseCount('0')).toBe(0);
    expect(lineTotal('12500', 3)).toBe('37500');
    expect(sumAmounts(['37500', '1000'])).toBe('38500');
    expect(minusFloor('1000', '1500')).toBe('0');
  });
});

describe('capabilities mirror the server grants', () => {
  it('vets/staff sell, return and keep stock; cost, corrections and delete stay with the owner', () => {
    expect(orgCapabilities('STAFF', false)).toMatchObject({
      canViewInventory: true,
      canManageInventory: true,
      canCreateSale: true,
      canReturnSale: true,
      canViewInventoryCost: false,
      canAdjustInventory: false,
      canDeleteInventory: false,
    });
    expect(orgCapabilities('OWNER', false).canViewInventoryCost).toBe(true);
    expect(orgCapabilities('SUPERVISOR', false).canCreateSale).toBe(false);
    expect(orgCapabilities('SUPERVISOR', false, ['sale.read']).canViewSales).toBe(true);
    const keys = (g: readonly { permissions: readonly string[] }[]) =>
      g.flatMap((x) => [...x.permissions]);
    for (const groups of [CLINIC_PERMISSION_GROUPS, OFFICE_PERMISSION_GROUPS]) {
      expect(keys(groups)).toEqual(
        expect.arrayContaining(['inventory.cost.read', 'inventory.stock.adjust', 'sale.return']),
      );
    }
  });
});

describe('receipt print', () => {
  it('escapes user text, pads to 7 rows, never prints a cost', () => {
    const html = receiptHtml(
      {
        org: { name: '<b>عيادة</b>', logoUrl: 'javascript:alert(1)' },
        receiptNo: 7,
        saleDate: '2026-12-13',
        customer: 'أبو "علي"',
        lines: [{ name: 'دواء <x>', quantity: 2, unitPrice: '5000', lineTotal: '10000' }],
        total: '10000',
        paidAmount: '4000',
        debtAmount: '6000',
        dueDate: '2026-12-30',
        note: null,
      },
      {
        services: 's',
        receiptNo: 'n',
        date: 'd',
        customer: 'c',
        columns: ['a', 'b', 'c', 'd'],
        total: 't',
        paid: 'p',
        remaining: 'r',
        dueDate: 'due',
        note: 'note',
        sign: 'sign',
        signature: 'sig',
        money: (a) => `${a} IQD`,
        dir: 'rtl',
      },
    );
    expect(html).toContain('&lt;b&gt;عيادة&lt;/b&gt;');
    expect(html).toContain('دواء &lt;x&gt;');
    expect(html).not.toContain('javascript:');
    expect(html).toContain('size: A5');
    expect(html.match(/<tr class="b">/g)).toHaveLength(6);
    expect(html).toContain('10,000');
    expect(html).toContain('2026-12-30');
  });
});

describe('InventoryListScreen', () => {
  const get = jest.spyOn(organizationsApi, 'get');
  const items = jest.spyOn(salesApi, 'items');
  beforeEach(() => {
    resetRouterMock();
    setSearchParams({ organizationId: 'o1' });
    items.mockReset().mockResolvedValue({
      items: [item],
      meta: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
    });
  });

  it('staff see the stock rows, "مادة جديدة" and the alerts tab filter', async () => {
    get.mockReset().mockResolvedValue(org('STAFF'));
    renderWithProviders(<InventoryListScreen />);
    await waitFor(() => expect(screen.getByTestId('item-i1')).toBeOnTheScreen());
    expect(screen.getByTestId('items-new')).toBeOnTheScreen();
    fireEvent.press(screen.getByTestId('item-sell-i1'));
    expect(routerMock.push).toHaveBeenCalledWith(expect.stringContaining('/new?itemId=i1'));
    fireEvent.press(screen.getByTestId('items-tab-alerts'));
    await waitFor(() =>
      expect(items).toHaveBeenLastCalledWith('o1', expect.objectContaining({ status: 'alerts' })),
    );
  });

  it('no inventory permission → locked page, no request', async () => {
    get.mockReset().mockResolvedValue(org('SUPERVISOR', []));
    renderWithProviders(<InventoryListScreen />);
    await waitFor(() => expect(screen.getByText('ليس لديك صلاحية لهذا القسم.')).toBeOnTheScreen());
    expect(items).not.toHaveBeenCalled();
  });
});

/** One page of the paged sellable-items response. */
const pageOf = (items: SellableItem[], page = 1, totalPages = 1) => ({
  items,
  meta: { page, pageSize: 30, total: items.length * totalPages, totalPages },
});
const many = (n: number, from = 1): SellableItem[] =>
  Array.from({ length: n }, (_, k) => ({
    ...sellable,
    id: `m${from + k}`,
    name: `Material ${from + k}`,
  }));

describe('NewSaleScreen — materials selector (two visible rows, scroll for the rest)', () => {
  const get = jest.spyOn(organizationsApi, 'get');
  const sell = jest.spyOn(salesApi, 'sellable');
  beforeEach(() => {
    resetRouterMock();
    setSearchParams({ organizationId: 'o1' });
    get.mockReset().mockResolvedValue(org('STAFF'));
    sell.mockReset();
  });

  const box = () => screen.getByTestId('sale-pick-list');
  const scroller = () => screen.getByTestId('sale-pick-scroll');

  it('zero materials: the empty line, nothing scrolls', async () => {
    sell.mockResolvedValue(pageOf([]));
    renderWithProviders(<NewSaleScreen />);
    await waitFor(() => expect(screen.getByText(/لا توجد مواد/)).toBeOnTheScreen());
    expect(scroller().props.scrollEnabled).toBe(false);
  });

  it.each([1, 2, 3])('%i material(s): all shown, the box does not scroll', async (n) => {
    sell.mockResolvedValue(pageOf(many(n)));
    renderWithProviders(<NewSaleScreen />);
    await waitFor(() => expect(screen.getByTestId(`sale-pick-m${n}`)).toBeOnTheScreen());
    expect(scroller().props.scrollEnabled).toBe(false);
  });

  it.each(['CLINIC', 'VETERINARY_OFFICE'])(
    '%s: more than three → a three-row box that scrolls, and the next page loads at the end',
    async (type) => {
      get.mockResolvedValue(org('STAFF', undefined, type));
      sell.mockImplementation(async (_org, p) =>
        p.page === 1 ? pageOf(many(30), 1, 2) : pageOf(many(5, 31), 2, 2),
      );
      renderWithProviders(<NewSaleScreen />);
      await waitFor(() => expect(screen.getByTestId('sale-pick-m30')).toBeOnTheScreen());
      // Exactly three fixed-height rows fit: 3 × 84 + 4 × 6 gap + 2 border.
      expect(box().props.style).toEqual(expect.objectContaining({ maxHeight: 278 }));
      expect(scroller().props.scrollEnabled).toBe(true);
      expect(sell).toHaveBeenCalledTimes(1);
      // Scrolling to the end of the box loads the rest — no 20-item cap.
      fireEvent.scroll(scroller(), {
        nativeEvent: {
          contentOffset: { y: 2000 },
          contentSize: { height: 2100, width: 300 },
          layoutMeasurement: { height: 278, width: 300 },
        },
      });
      await waitFor(() => expect(screen.getByTestId('sale-pick-m35')).toBeOnTheScreen());
      expect(sell).toHaveBeenLastCalledWith('o1', expect.objectContaining({ page: 2 }));
      // A material from the second page is selectable like any other.
      fireEvent.press(screen.getByTestId('sale-pick-m35'));
      await waitFor(() => expect(screen.getByTestId('sale-total')).toHaveTextContent('12,500 د.ع'));
    },
  );
});

describe('NewSaleScreen — the paper receipt', () => {
  const get = jest.spyOn(organizationsApi, 'get');
  const sell = jest.spyOn(salesApi, 'sellable');
  const create = jest.spyOn(salesApi, 'createReceipt');
  beforeEach(() => {
    resetRouterMock();
    setSearchParams({ organizationId: 'o1' });
    get.mockReset().mockResolvedValue(org('STAFF'));
    sell.mockReset().mockResolvedValue(pageOf([sellable]));
    create.mockReset().mockResolvedValue({ id: 'r1', receiptNo: 12 } as never);
  });

  it('adds the earliest batch, totals it, and posts a cash receipt with a request id', async () => {
    renderWithProviders(<NewSaleScreen />);
    await waitFor(() => expect(screen.getByTestId('sale-pick-i1')).toBeOnTheScreen());
    fireEvent.press(screen.getByTestId('sale-pick-i1'));
    fireEvent.press(screen.getByTestId('sale-pick-i1'));
    await waitFor(() => expect(screen.getByTestId('sale-total')).toHaveTextContent('25,000 د.ع'));
    fireEvent.press(screen.getByTestId('sale-save'));
    await waitFor(() => expect(create).toHaveBeenCalled());
    const [, input] = create.mock.calls[0]!;
    expect(input).toMatchObject({
      clientId: null,
      paidAmount: '25000',
      lines: [{ itemId: 'i1', batchId: 'b1', quantity: 2, unitPrice: '12500' }],
    });
    expect(input.requestId).toMatch(/^[0-9a-f-]{36}$/);
    await waitFor(() =>
      expect(routerMock.replace).toHaveBeenCalledWith(expect.stringContaining('receiptId=r1')),
    );
  });

  it('the picker shows each material image + purchase price in a bounded, scrollable box', async () => {
    sell.mockResolvedValue(
      pageOf([
        { ...sellable, imageUrl: 'https://cdn.example/i1.jpg', purchasePrice: '9000' },
        { ...sellable, id: 'i2', name: 'Other', imageUrl: null, purchasePrice: null },
      ]),
    );
    renderWithProviders(<NewSaleScreen />);
    await waitFor(() => expect(screen.getByTestId('sale-pick-i1')).toBeOnTheScreen());
    // Purchase price only when the server sent it (inventory.cost.read).
    expect(screen.getByTestId('sale-pick-i1')).toHaveTextContent(/الشراء 9,000/);
    expect(screen.getByTestId('sale-pick-i2')).not.toHaveTextContent(/الشراء/);
    // The batch and the purchase price are separate lines in a taller row.
    expect(screen.getByTestId('sale-pick-batch-i1')).not.toHaveTextContent(/الشراء/);
    expect(screen.getByTestId('sale-pick-cost-i1')).toHaveTextContent(/^الشراء 9,000/);
    expect(screen.getByTestId('sale-pick-i1')).toHaveStyle({ height: 110 });
    const box = screen.getByTestId('sale-pick-list');
    expect(box.props.style).toEqual(expect.objectContaining({ maxHeight: expect.any(Number) }));
    // Picking still totals by the sale price, not the cost.
    fireEvent.press(screen.getByTestId('sale-pick-i1'));
    await waitFor(() => expect(screen.getByTestId('sale-total')).toHaveTextContent('12,500 د.ع'));
  });

  it('a credit sale without a client is refused client-side', async () => {
    renderWithProviders(<NewSaleScreen />);
    await waitFor(() => expect(screen.getByTestId('sale-pick-i1')).toBeOnTheScreen());
    fireEvent.press(screen.getByTestId('sale-pick-i1'));
    fireEvent.press(screen.getByTestId('sale-method-CREDIT'));
    fireEvent.press(screen.getByTestId('sale-save'));
    await waitFor(() =>
      expect(screen.getByText('البيع الآجل أو الجزئي يحتاج اسم عميل')).toBeOnTheScreen(),
    );
    expect(create).not.toHaveBeenCalled();
  });

  it('more than the batch holds is flagged before posting', async () => {
    renderWithProviders(<NewSaleScreen />);
    await waitFor(() => expect(screen.getByTestId('sale-pick-i1')).toBeOnTheScreen());
    fireEvent.press(screen.getByTestId('sale-pick-i1'));
    const qty = await screen.findByTestId(/^sale-qty-/);
    fireEvent.changeText(qty, '4');
    expect(screen.getByText('المتوفر 3')).toBeOnTheScreen();
    fireEvent.press(screen.getByTestId('sale-save'));
    expect(create).not.toHaveBeenCalled();
  });

  it('a manual line posts as manual with its own price', async () => {
    renderWithProviders(<NewSaleScreen />);
    await waitFor(() => expect(screen.getByTestId('sale-manual')).toBeOnTheScreen());
    // "إدخال يدوي" adds a row to the paper table, edited in place.
    fireEvent.press(screen.getByTestId('sale-manual'));
    fireEvent.changeText(await screen.findByTestId(/^sale-name-/), 'كشف ميداني');
    fireEvent.changeText(screen.getByTestId(/^sale-price-/), '15000');
    fireEvent.press(screen.getByTestId('sale-save'));
    await waitFor(() => expect(create).toHaveBeenCalled());
    expect(create.mock.calls[0]![1].lines).toEqual([
      { manual: true, name: 'كشف ميداني', quantity: 1, unitPrice: '15000' },
    ]);
  });
});

describe('ReceiptScreen', () => {
  const get = jest.spyOn(organizationsApi, 'get');
  const getReceipt = jest.spyOn(salesApi, 'receipt');
  const ret = jest.spyOn(salesApi, 'createReturn');
  const receipt: Receipt = {
    id: 'r1',
    receiptNo: 12,
    clientId: 'c1',
    customerName: 'أبو علي',
    saleDate: '2026-12-13',
    total: '25000',
    paidAmount: '5000',
    debtAmount: '20000',
    remaining: '20000',
    returnedTotal: '0',
    paymentMethod: 'PARTIAL',
    dueDate: '2026-12-30',
    createdByName: 'سارة',
    createdAt: '',
    note: null,
    returns: [],
    lines: [
      {
        id: 'l1',
        lineNo: 1,
        manual: false,
        itemId: 'i1',
        batchId: 'b1',
        name: 'أوكسي تتراسايكلين',
        unit: 'علبة',
        itemType: 'VET_DRUG',
        batchNo: 'A1',
        expiryDate: null,
        quantity: 2,
        unitPrice: '12500',
        unitCost: null,
        lineTotal: '25000',
        returnedQuantity: 0,
        returnableQuantity: 2,
      },
    ],
  };
  beforeEach(() => {
    resetRouterMock();
    setSearchParams({ organizationId: 'o1', receiptId: 'r1' });
    getReceipt.mockReset().mockResolvedValue(receipt);
    ret.mockReset().mockResolvedValue(receipt);
  });

  it('shows the paper and records a restocked return within the returnable quantity', async () => {
    get.mockReset().mockResolvedValue(org('STAFF'));
    renderWithProviders(<ReceiptScreen />);
    await waitFor(() =>
      expect(screen.getByTestId('receipt-total')).toHaveTextContent('25,000 د.ع'),
    );
    fireEvent.press(screen.getByTestId('receipt-return'));
    fireEvent.changeText(screen.getByTestId('return-qty-l1'), '3');
    fireEvent.changeText(screen.getByTestId('return-reason'), 'تالف');
    fireEvent.press(screen.getByTestId('return-save'));
    expect(ret).not.toHaveBeenCalled();
    fireEvent.changeText(screen.getByTestId('return-qty-l1'), '1');
    fireEvent.press(screen.getByTestId('return-save'));
    await waitFor(() => expect(ret).toHaveBeenCalled());
    expect(ret.mock.calls[0]![2]).toMatchObject({
      reason: 'تالف',
      lines: [{ lineId: 'l1', quantity: 1, restock: true }],
    });
  });

  it('a read-only grant sees the receipt but cannot return', async () => {
    get.mockReset().mockResolvedValue(org('SUPERVISOR', ['sale.read']));
    renderWithProviders(<ReceiptScreen />);
    await waitFor(() => expect(screen.getByTestId('receipt-total')).toBeOnTheScreen());
    expect(screen.queryByTestId('receipt-return')).toBeNull();
    expect(screen.queryByTestId('receipt-edit')).toBeNull();
    expect(screen.queryByTestId('receipt-delete')).toBeNull();
  });

  it('"حذف الوصل": staff do not see it; the owner voids with a reason', async () => {
    const voidCall = jest.spyOn(salesApi, 'voidReceipt');
    voidCall.mockReset().mockResolvedValue({ ...receipt } as never);
    get.mockReset().mockResolvedValue(org('STAFF'));
    const view = renderWithProviders(<ReceiptScreen />);
    await waitFor(() => expect(screen.getByTestId('receipt-total')).toBeOnTheScreen());
    expect(screen.queryByTestId('receipt-delete')).toBeNull();
    expect(screen.queryByTestId('receipt-edit')).toBeNull();
    view.unmount();

    get.mockReset().mockResolvedValue(org('OWNER'));
    renderWithProviders(<ReceiptScreen />);
    fireEvent.press(await screen.findByTestId('receipt-delete'));
    fireEvent.press(screen.getByTestId('receipt-void-confirm'));
    expect(voidCall).not.toHaveBeenCalled();
    fireEvent.changeText(screen.getByTestId('receipt-void-reason'), 'وصل مكرر');
    fireEvent.press(screen.getByTestId('receipt-void-confirm'));
    await waitFor(() => expect(voidCall).toHaveBeenCalledWith('o1', 'r1', { reason: 'وصل مكرر' }));
  });

  it('a voided receipt shows the banner and its replacement, and offers no actions', async () => {
    get.mockReset().mockResolvedValue(org('OWNER'));
    getReceipt.mockReset().mockResolvedValue({
      ...receipt,
      currency: 'USD',
      voided: {
        at: '2026-12-20T10:00:00.000Z',
        byName: 'د. علي',
        reason: 'خطأ في الكمية',
        debtCredit: '20000',
        refund: '5000',
      },
      replacedBy: { id: 'r2', receiptNo: 13 },
    } as never);
    renderWithProviders(<ReceiptScreen />);
    await waitFor(() => expect(screen.getByTestId('receipt-voided')).toBeOnTheScreen());
    expect(screen.getByText(/خطأ في الكمية/)).toBeOnTheScreen();
    expect(screen.getByText('المجموع فقط ($)')).toBeOnTheScreen();
    expect(screen.queryByTestId('receipt-delete')).toBeNull();
    expect(screen.queryByTestId('receipt-edit')).toBeNull();
    expect(screen.queryByTestId('receipt-return')).toBeNull();
    fireEvent.press(screen.getByTestId('receipt-replaced-by'));
    expect(routerMock.push).toHaveBeenCalledWith(expect.stringContaining('receiptId=r2'));
  });
});

describe('NewSaleScreen — "بدون اسم" with a typed name, and "تعديل الوصل"', () => {
  const get = jest.spyOn(organizationsApi, 'get');
  const sell = jest.spyOn(salesApi, 'sellable');
  const create = jest.spyOn(salesApi, 'createReceipt');
  const getReceipt = jest.spyOn(salesApi, 'receipt');
  const reissue = jest.spyOn(salesApi, 'reissueReceipt');
  beforeEach(() => {
    resetRouterMock();
    get.mockReset().mockResolvedValue(org('OWNER'));
    sell.mockReset().mockResolvedValue(pageOf([sellable]));
    create.mockReset().mockResolvedValue({ id: 'r1', receiptNo: 12 } as never);
    reissue.mockReset().mockResolvedValue({ id: 'r9', receiptNo: 14 } as never);
  });

  it('a cash sale to an unregistered customer carries the typed name', async () => {
    setSearchParams({ organizationId: 'o1' });
    renderWithProviders(<NewSaleScreen />);
    fireEvent.press(await screen.findByTestId('sale-pick-i1'));
    fireEvent.press(screen.getByTestId('sale-no-name'));
    fireEvent.changeText(screen.getByTestId('sale-customer-free-name'), '  حجي محمود ');
    expect(screen.getByTestId('sale-customer-name')).toHaveTextContent('حجي محمود');
    fireEvent.press(screen.getByTestId('sale-save'));
    await waitFor(() => expect(create).toHaveBeenCalled());
    expect(create.mock.calls[0]![1]).toMatchObject({ clientId: null, customerName: 'حجي محمود' });
  });

  it('a half-typed customer search blocks saving until a result or "بدون اسم" is chosen', async () => {
    setSearchParams({ organizationId: 'o1' });
    renderWithProviders(<NewSaleScreen />);
    fireEvent.press(await screen.findByTestId('sale-pick-i1'));
    fireEvent.changeText(screen.getByTestId('sale-customer-search'), 'أبو');
    fireEvent.press(screen.getByTestId('sale-save'));
    expect(
      await screen.findByText('اختر الاسم من نتائج البحث أو اضغط «بدون اسم»'),
    ).toBeOnTheScreen();
    expect(create).not.toHaveBeenCalled();
  });

  it('edit mode opens with the receipt and saves a correction with a reason', async () => {
    setSearchParams({ organizationId: 'o1', editReceiptId: 'r1' });
    getReceipt.mockReset().mockResolvedValue({
      id: 'r1',
      receiptNo: 12,
      clientId: null,
      customerName: 'زبون',
      saleDate: '2026-12-13',
      total: '25000',
      paidAmount: '25000',
      debtAmount: '0',
      remaining: '0',
      returnedTotal: '0',
      paymentMethod: 'CASH',
      dueDate: null,
      createdByName: 'x',
      createdAt: '2026-12-13T10:00:00.000Z',
      currency: 'IQD',
      voided: null,
      note: null,
      returns: [],
      lines: [
        {
          id: 'l1',
          lineNo: 1,
          manual: false,
          itemId: 'i1',
          batchId: 'b1',
          name: 'أوكسي',
          unit: 'علبة',
          itemType: 'VET_DRUG',
          batchNo: 'A1',
          expiryDate: null,
          quantity: 2,
          unitPrice: '12500',
          unitCost: null,
          lineTotal: '25000',
          returnedQuantity: 0,
          returnableQuantity: 2,
        },
      ],
    } as never);
    renderWithProviders(<NewSaleScreen />);
    await waitFor(() => expect(screen.getByTestId('sale-total')).toHaveTextContent('25,000 د.ع'));
    expect(screen.getByTestId('sale-customer-name')).toHaveTextContent('زبون');
    fireEvent.changeText(screen.getByTestId(/^sale-qty-/), '1');
    fireEvent.press(screen.getByTestId('sale-save'));
    expect(await screen.findByText('اكتب سبب التعديل')).toBeOnTheScreen();
    fireEvent.changeText(screen.getByTestId('sale-edit-reason'), 'الكمية 1');
    fireEvent.press(screen.getByTestId('sale-save'));
    await waitFor(() => expect(reissue).toHaveBeenCalled());
    const [orgId, receiptId, input] = reissue.mock.calls[0]!;
    expect([orgId, receiptId]).toEqual(['o1', 'r1']);
    expect(input).toMatchObject({
      reason: 'الكمية 1',
      clientId: null,
      customerName: 'زبون',
      paidAmount: '12500',
      lines: [{ itemId: 'i1', batchId: 'b1', quantity: 1, unitPrice: '12500' }],
    });
    expect(create).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(routerMock.replace).toHaveBeenCalledWith(expect.stringContaining('receiptId=r9')),
    );
  });
});
