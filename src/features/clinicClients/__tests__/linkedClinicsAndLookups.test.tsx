import { classifyClinicCode } from '@/features/clinicDashboard/clinicCode';
import { renderWithProviders, screen, waitFor } from '@/test-utils/render';
import { resetRouterMock } from '@/test-utils/routerMock';

import { myClinicRelationsApi } from '../api';
import { LinkedClinicsCard } from '../components/LinkedClinicsCard';
import { lookupMissMessage } from '../lookupMiss';
import type { ClientRelation } from '../types';

jest.mock('expo-router', () => require('@/test-utils/routerMock').expoRouter);

const rel = (
  over: Partial<ClientRelation> & { clinicId: string; name: string },
): ClientRelation => ({
  relationId: `r-${over.clinicId}-${over.kind ?? 'BREEDER'}`,
  kind: 'BREEDER',
  linkStatus: 'LINKED',
  clinic: { id: over.clinicId, name: over.name, address: null, phone: null, logoUrl: null },
  farm: null,
  sections: [],
  requestedAt: null,
  leftAt: null,
  previous: false,
  ...over,
});

describe('LinkedClinicsCard', () => {
  const list = jest.spyOn(myClinicRelationsApi, 'list');
  beforeEach(() => {
    resetRouterMock();
    list.mockReset();
  });

  it('lists CURRENT links only, once per clinic across kinds', async () => {
    list.mockImplementation(async (kind) =>
      kind === 'CUSTOMER'
        ? [rel({ clinicId: 'o1', name: 'مكتب النور', kind: 'CUSTOMER' })]
        : [
            rel({ clinicId: 'o1', name: 'مكتب النور' }),
            rel({ clinicId: 'c2', name: 'عيادة مؤرشفة', previous: true }),
            rel({ clinicId: 'c3', name: 'عيادة غادرها', linkStatus: 'LEFT', previous: true }),
          ],
    );
    renderWithProviders(<LinkedClinicsCard kinds={['CUSTOMER', 'BREEDER']} />);
    await waitFor(() => expect(screen.getByText('مكتب النور')).toBeOnTheScreen());
    expect(screen.getAllByText('مكتب النور')).toHaveLength(1);
    expect(screen.queryByText('عيادة مؤرشفة')).toBeNull();
    expect(screen.queryByText('عيادة غادرها')).toBeNull();
  });

  it('renders nothing when no relationship is current (archived / ended)', async () => {
    list.mockResolvedValue([rel({ clinicId: 'c2', name: 'عيادة مؤرشفة', previous: true })]);
    renderWithProviders(<LinkedClinicsCard kinds={['BREEDER']} testID="lc" />);
    await waitFor(() => expect(list).toHaveBeenCalled());
    expect(screen.queryByTestId('lc')).toBeNull();
  });

  it('FIELD waits for the farm id and asks for that farm', async () => {
    list.mockResolvedValue([rel({ clinicId: 'c1', name: 'عيادة الحقل', kind: 'FIELD' })]);
    renderWithProviders(<LinkedClinicsCard kinds={['FIELD']} farmId="f1" />);
    await waitFor(() => expect(screen.getByText('عيادة الحقل')).toBeOnTheScreen());
    expect(list).toHaveBeenCalledWith('FIELD', 'f1');
  });
});

describe('add-by-ID reasons and classification', () => {
  it('names the real problem instead of "not found"', () => {
    expect(lookupMissMessage({ reason: 'WRONG_KIND', kind: 'farmJoin' }, 'field')).toMatch(
      /رمز انضمام طاقم المزرعة وليس معرف الحقل/,
    );
    expect(lookupMissMessage({ reason: 'WRONG_KIND', kind: 'field' }, 'account')).toMatch(
      /معرف حقل وليس معرف حساب/,
    );
    expect(lookupMissMessage({ reason: 'NOT_ACTIVE' }, 'field')).toMatch(/غير نشط/);
    expect(lookupMissMessage(undefined, 'account')).toMatch(/لا يوجد حساب بهذا المعرف/);
  });

  it('a typed staff join code is recognised as such, never a field ID', () => {
    expect(classifyClinicCode('FARM-9TL575', 'typed')).toEqual({ type: 'farmJoin' });
    expect(classifyClinicCode('farm9tl575', 'typed')).toEqual({ type: 'farmJoin' });
    expect(classifyClinicCode('bytari-field:K7M4QXR', 'scanned')).toEqual({
      type: 'field',
      code: 'K7M4QXR',
    });
    expect(classifyClinicCode('Farmer Ali', 'typed')).toEqual({ type: 'text', text: 'Farmer Ali' });
  });
});
