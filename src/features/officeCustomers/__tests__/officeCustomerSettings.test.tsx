import { myClientAccountsApi } from '@/features/clientAccounts/api/clientAccountsApi';
import {
  clinicClientsApi,
  myClinicRecordsApi,
} from '@/features/clinicClients/api/clinicClientsApi';
import { OrgRelationCard } from '@/features/clinicClients/components/OrgRelationCard';
import {
  CLINIC_CLIENT_SECTION_KEYS,
  type ClientRelation,
  type ClinicClient,
  type SectionSetting,
} from '@/features/clinicClients/types';
import { mySalesApi } from '@/features/sales/api/salesApi';
import { fireEvent, renderWithProviders, screen, waitFor } from '@/test-utils/render';
import { resetRouterMock, routerMock, setSearchParams } from '@/test-utils/routerMock';

import { officeCustomersApi } from '../api';
import OfficeCustomerSettingsScreen from '../screens/OfficeCustomerSettingsScreen';

jest.mock('expo-router', () => require('@/test-utils/routerMock').expoRouter);

const LOCKED = new Set(['notes', 'finpay', 'finbill', 'vacc', 'treat', 'remind']);
const sections = (): SectionSetting[] =>
  CLINIC_CLIENT_SECTION_KEYS.map((key, i) => ({
    key,
    active: true,
    quick: i < 4,
    shared: !LOCKED.has(key),
  }));

const customer: ClinicClient = {
  id: 'k1',
  kind: 'CUSTOMER',
  displayName: 'أحمد',
  phone: null,
  address: null,
  animalTypes: null,
  customerType: 'BREEDER',
  clinicNote: null,
  photoUrl: null,
  linkStatus: 'LINKED',
  linkedUser: null,
  contactUserId: null,
  farm: null,
  archivedAt: null,
  archiveReason: null,
  sections: sections(),
  sectionsCustomized: false,
  createdAt: '',
};

describe('OfficeCustomerSettingsScreen — "تخصيص الأيقونات" for office customers', () => {
  const get = jest.spyOn(officeCustomersApi, 'get');
  const defaults = jest.spyOn(officeCustomersApi, 'defaultSections');
  const save = jest.spyOn(officeCustomersApi, 'saveSections');
  const clinicSave = jest.spyOn(clinicClientsApi, 'saveSections');
  beforeEach(() => {
    resetRouterMock();
    get.mockReset().mockResolvedValue(customer);
    defaults.mockReset().mockResolvedValue(sections());
    save.mockReset().mockImplementation(async (_o, input) => input.sections);
    clinicSave.mockReset();
  });

  it('hides one icon for one customer through the office endpoint (never the clinic one)', async () => {
    setSearchParams({ organizationId: 'o1', clientId: 'k1' });
    renderWithProviders(<OfficeCustomerSettingsScreen />);
    // Office-only lock label and catalogue: no medical sections offered.
    await screen.findAllByText('للمكتب فقط');
    expect(screen.queryByText('اللقاحات')).toBeNull();

    fireEvent(screen.getByTestId('section-shared-debt'), 'valueChange', false);
    fireEvent.press(screen.getByTestId('sections-save'));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    const [orgId, input] = save.mock.calls[0]!;
    expect(orgId).toBe('o1');
    expect(input.clientId).toBe('k1');
    expect(input.scope).toBe('one');
    expect('kind' in input).toBe(false);
    expect(input.sections.find((s) => s.key === 'debt')?.shared).toBe(false);
    expect(clinicSave).not.toHaveBeenCalled();
    await waitFor(() => expect(routerMock.back).toHaveBeenCalled());
  });

  it('applies to all current and new customers from the general settings', async () => {
    setSearchParams({ organizationId: 'o1' });
    renderWithProviders(<OfficeCustomerSettingsScreen />);
    await screen.findByTestId('sections-save');
    expect(get).not.toHaveBeenCalled();
    fireEvent(screen.getByTestId('section-visible-finreceipts'), 'valueChange', false);
    fireEvent.press(screen.getByTestId('sections-scope-all'));
    fireEvent.press(screen.getByTestId('sections-save'));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    const input = save.mock.calls[0]![1];
    expect(input.scope).toBe('all');
    expect(input.clientId).toBeUndefined();
    expect(input.sections.find((s) => s.key === 'finreceipts')?.active).toBe(false);
  });
});

describe('OrgRelationCard — client-side clinic / office card', () => {
  const counters = jest.spyOn(myClinicRecordsApi, 'counters');
  const account = jest.spyOn(myClientAccountsApi, 'account');
  const receipts = jest.spyOn(mySalesApi, 'receipts');
  beforeEach(() => {
    resetRouterMock();
    counters.mockReset().mockResolvedValue([{ section: 'vacc', unread: 2, due: 0, total: 5 }]);
    account.mockReset().mockResolvedValue({ openCharges: [{}, {}, {}], unread: 1 } as never);
    receipts.mockReset().mockResolvedValue({
      items: [],
      meta: { page: 1, pageSize: 20, total: 7, totalPages: 1 },
    } as never);
  });

  const relation = (over: Partial<ClientRelation>): ClientRelation => ({
    relationId: 'r1',
    kind: 'BREEDER',
    linkStatus: 'LINKED',
    clinic: {
      id: 'c1',
      name: 'عيادة الرحمة',
      address: 'أربيل',
      phone: '07501234567',
      logoUrl: null,
    },
    farm: null,
    sections: [],
    requestedAt: null,
    leftAt: null,
    previous: false,
    ...over,
  });
  const s = (key: SectionSetting['key'], quick = true): SectionSetting => ({
    key,
    active: true,
    quick,
    shared: true,
  });

  it('clinic: only the shared shortcuts, with counts and an unread badge; collapses; opens more', async () => {
    renderWithProviders(
      <OrgRelationCard
        relation={relation({ sections: [s('contact'), s('vacc'), s('debt'), s('treat', false)] })}
      />,
    );
    expect(screen.getByText('عيادة الرحمة')).toBeTruthy();
    expect(screen.getByTestId('org-tile-contact')).toBeTruthy();
    expect(screen.getByTestId('org-tile-vacc')).toBeTruthy();
    expect(screen.getByTestId('org-tile-debt')).toBeTruthy();
    expect(screen.queryByTestId('org-tile-treat')).toBeNull();
    expect(await screen.findByText('5')).toBeTruthy(); // vacc total
    expect(screen.getByText('2')).toBeTruthy(); // vacc unread badge
    expect(await screen.findByText('3')).toBeTruthy(); // open debts

    fireEvent.press(screen.getByTestId('org-tile-vacc'));
    expect(routerMock.push).toHaveBeenLastCalledWith(expect.stringContaining('r1'));

    fireEvent.press(screen.getByTestId('org-card-c1-toggle'));
    expect(screen.queryByTestId('org-tile-vacc')).toBeNull();

    fireEvent.press(screen.getByTestId('org-card-c1-more'));
    expect(routerMock.push).toHaveBeenLastCalledWith(expect.stringContaining('r1'));
  });

  it('office: receipts tile counts the customer’s receipts; a hidden section has no tile', async () => {
    renderWithProviders(
      <OrgRelationCard
        relation={relation({
          kind: 'CUSTOMER',
          clinic: {
            id: 'o1',
            name: 'مكتب النور',
            address: null,
            phone: null,
            logoUrl: null,
            type: 'VETERINARY_OFFICE',
          },
          sections: [s('contact'), s('finreceipts')],
        })}
      />,
    );
    expect(await screen.findByText('7')).toBeTruthy();
    expect(screen.queryByTestId('org-tile-debt')).toBeNull();
    expect(account).not.toHaveBeenCalled();
    expect(counters).not.toHaveBeenCalled();
  });

  it('previous relation: header only, no tiles or counters', () => {
    renderWithProviders(
      <OrgRelationCard relation={relation({ sections: [s('vacc')] })} previous />,
    );
    expect(screen.queryByTestId('org-tile-vacc')).toBeNull();
    expect(counters).not.toHaveBeenCalled();
  });
});
