import { homeSectionsApi } from '@/features/homeSections/api';
import { initI18n } from '@/i18n';
import { fireEvent, renderWithProviders, screen, waitFor } from '@/test-utils/render';
import { resetRouterMock, setSearchParams } from '@/test-utils/routerMock';

import { adminApi } from '../api';
import AdminOrganizationsScreen from '../screens/AdminOrganizationsScreen';

jest.mock('expo-router', () => require('@/test-utils/routerMock').expoRouter);

/** Permission keys the mocked user holds. */
let mockPerms = new Set<string>();
jest.mock('@/hooks', () => ({
  ...jest.requireActual('@/hooks'),
  useCapabilities: () => ({
    isAdmin: mockPerms.has('home_section.manage'),
    isModerator: false,
    supervisorDomains: ['SYNDICATE'],
    isSupervisorOf: () => false,
    can: (key: string) => mockPerms.has(key),
  }),
}));

const page = <T,>(items: T[]) => ({
  items,
  meta: { page: 1, pageSize: 20, total: items.length, totalPages: 1 },
});

beforeAll(() => initI18n('ar'));
beforeEach(() => {
  resetRouterMock();
  jest.spyOn(adminApi, 'listOrganizations').mockResolvedValue(page([]));
  jest.spyOn(adminApi, 'listPendingOrganizations').mockResolvedValue(page([]));
});
afterEach(() => jest.restoreAllMocks());

describe('Syndicate management — "إظهار قسم نقابة الأطباء البيطريين" switch', () => {
  it('the admin sees and uses the switch on the syndicate list', async () => {
    mockPerms = new Set(['home_section.manage', 'syndicate.admin.create']);
    jest
      .spyOn(homeSectionsApi, 'adminVisibility')
      .mockResolvedValue({
        veterinarySyndicateSectionEnabled: true,
        veterinarySyndicateHomeEnabled: true,
      });
    const update = jest
      .spyOn(homeSectionsApi, 'updateVisibility')
      .mockResolvedValue({
        veterinarySyndicateSectionEnabled: false,
        veterinarySyndicateHomeEnabled: true,
      });
    setSearchParams({ type: 'SYNDICATE' });
    renderWithProviders(<AdminOrganizationsScreen />);

    expect(await screen.findByText('إظهار نقابة الأطباء البيطريين في صفحة الأقسام')).toBeTruthy();
    fireEvent(screen.getByTestId('toggle-syndicate-section'), 'valueChange', false);
    await waitFor(() =>
      expect(update).toHaveBeenCalledWith({ veterinarySyndicateSectionEnabled: false }),
    );
    expect(
      await screen.findByText('معطّل — نقابة الأطباء البيطريين مخفية من صفحة الأقسام.'),
    ).toBeTruthy();
  });

  it('a syndicate supervisor without home_section.manage does not see it', async () => {
    mockPerms = new Set(['organization.admin.read']);
    const read = jest.spyOn(homeSectionsApi, 'adminVisibility');
    setSearchParams({ type: 'SYNDICATE' });
    renderWithProviders(<AdminOrganizationsScreen />);
    await waitFor(() => expect(adminApi.listOrganizations).toHaveBeenCalled());
    expect(screen.queryByTestId('toggle-syndicate-section')).toBeNull();
    expect(read).not.toHaveBeenCalled();
  });

  it('other organization types never show it', async () => {
    mockPerms = new Set(['home_section.manage']);
    const read = jest.spyOn(homeSectionsApi, 'adminVisibility');
    setSearchParams({ type: 'CLINIC' });
    renderWithProviders(<AdminOrganizationsScreen />);
    await waitFor(() => expect(adminApi.listOrganizations).toHaveBeenCalled());
    expect(screen.queryByTestId('toggle-syndicate-section')).toBeNull();
    expect(read).not.toHaveBeenCalled();
  });
});
