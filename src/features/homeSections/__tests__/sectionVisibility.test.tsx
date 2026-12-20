import VeterinarianCategoriesScreen from '@/features/hub/screens/VeterinarianCategoriesScreen';
import { ApiError } from '@/services/api';
import { fireEvent, renderWithProviders, screen, waitFor } from '@/test-utils/render';
import { resetRouterMock, routerMock } from '@/test-utils/routerMock';

import { homeSectionsApi } from '../api';
import { SyndicateSectionSwitch } from '../components';
import AdminHomeSectionsScreen from '../screens/AdminHomeSectionsScreen';
import { HOME_SECTION_KEYS, type HomeSectionImage } from '../types';

jest.mock('expo-router', () => require('@/test-utils/routerMock').expoRouter);
jest.mock('expo-image', () => ({ Image: require('react-native').Image }));

const SYNDICATE = 'نقابة الأطباء البيطريين';

const sections: HomeSectionImage[] = HOME_SECTION_KEYS.map((key) => ({
  key,
  page: key.startsWith('VET_') ? 'VETERINARIAN_HOME' : 'PET_OWNER_HOME',
  imageUrl: null,
  updatedAt: null,
}));

const serverError = () =>
  new ApiError({ status: 500, code: 'INTERNAL_ERROR', message: 'boom' } as never);

describe('Sections page — Veterinary Syndicate visibility', () => {
  const visibility = jest.spyOn(homeSectionsApi, 'visibility');

  beforeEach(() => {
    resetRouterMock();
    visibility.mockReset();
  });
  afterAll(() => jest.restoreAllMocks());

  it('enabled → the syndicate card is shown and opens the syndicates', async () => {
    visibility.mockResolvedValue({ veterinarySyndicateSectionEnabled: true });
    renderWithProviders(<VeterinarianCategoriesScreen />);
    await waitFor(() => expect(visibility).toHaveBeenCalled());
    fireEvent.press(await screen.findByText(SYNDICATE));
    expect(routerMock.push).toHaveBeenCalledWith('/(app)/syndicates');
  });

  it('disabled → the card is hidden; every other section keeps its place', async () => {
    visibility.mockResolvedValue({ veterinarySyndicateSectionEnabled: false });
    renderWithProviders(<VeterinarianCategoriesScreen />);
    await waitFor(() => expect(screen.queryByText(SYNDICATE)).toBeNull());
    for (const label of ['استفسارات', 'المجلة البيطرية', 'المتجر', 'الإعدادات']) {
      expect(screen.queryAllByText(label).length).toBeGreaterThan(0);
    }
  });

  it('while loading, or when the read fails, the card stays (a failure is not "disabled")', async () => {
    visibility.mockReturnValue(new Promise(() => {}));
    const loading = renderWithProviders(<VeterinarianCategoriesScreen />);
    expect(screen.getByText(SYNDICATE)).toBeTruthy();
    loading.unmount();

    visibility.mockRejectedValue(serverError());
    renderWithProviders(<VeterinarianCategoriesScreen />);
    await waitFor(() => expect(visibility).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 0));
    expect(screen.getByText(SYNDICATE)).toBeTruthy();
  });
});

describe('Admin — "إظهار قسم نقابة الأطباء البيطريين" switch', () => {
  beforeEach(() => {
    jest.spyOn(homeSectionsApi, 'adminList').mockResolvedValue(sections);
  });
  afterEach(() => jest.restoreAllMocks());

  it('shows the saved status and disables the section (saving state, then confirmation)', async () => {
    jest
      .spyOn(homeSectionsApi, 'adminVisibility')
      .mockResolvedValue({ veterinarySyndicateSectionEnabled: true });
    let resolve!: (v: { veterinarySyndicateSectionEnabled: boolean }) => void;
    const update = jest
      .spyOn(homeSectionsApi, 'updateVisibility')
      .mockReturnValue(new Promise((r) => (resolve = r)));

    renderWithProviders(<SyndicateSectionSwitch />);
    expect(await screen.findByText('إظهار نقابة الأطباء البيطريين في صفحة الأقسام')).toBeTruthy();
    expect(screen.getByText('مُفعّل — تظهر نقابة الأطباء البيطريين في صفحة الأقسام.')).toBeTruthy();

    fireEvent(screen.getByTestId('toggle-syndicate-section'), 'valueChange', false);
    await waitFor(() =>
      expect(update).toHaveBeenCalledWith({ veterinarySyndicateSectionEnabled: false }),
    );
    expect(await screen.findByText('جارٍ الحفظ…')).toBeTruthy();

    resolve({ veterinarySyndicateSectionEnabled: false });
    expect(
      await screen.findByText('معطّل — نقابة الأطباء البيطريين مخفية من صفحة الأقسام.'),
    ).toBeTruthy();
    expect(
      await screen.findByText('تم إخفاء نقابة الأطباء البيطريين من صفحة الأقسام.'),
    ).toBeTruthy();
  });

  it('re-enables a disabled section', async () => {
    jest
      .spyOn(homeSectionsApi, 'adminVisibility')
      .mockResolvedValue({ veterinarySyndicateSectionEnabled: false });
    const update = jest
      .spyOn(homeSectionsApi, 'updateVisibility')
      .mockResolvedValue({ veterinarySyndicateSectionEnabled: true });
    renderWithProviders(<SyndicateSectionSwitch />);
    expect(
      await screen.findByText('معطّل — نقابة الأطباء البيطريين مخفية من صفحة الأقسام.'),
    ).toBeTruthy();
    fireEvent(screen.getByTestId('toggle-syndicate-section'), 'valueChange', true);
    await waitFor(() =>
      expect(update).toHaveBeenCalledWith({ veterinarySyndicateSectionEnabled: true }),
    );
    expect(
      await screen.findByText('تم إظهار نقابة الأطباء البيطريين في صفحة الأقسام.'),
    ).toBeTruthy();
  });

  it('a failed save shows an error and keeps the saved status', async () => {
    jest
      .spyOn(homeSectionsApi, 'adminVisibility')
      .mockResolvedValue({ veterinarySyndicateSectionEnabled: true });
    const update = jest.spyOn(homeSectionsApi, 'updateVisibility').mockRejectedValue(serverError());
    renderWithProviders(<SyndicateSectionSwitch />);
    await screen.findByText('إظهار نقابة الأطباء البيطريين في صفحة الأقسام');
    fireEvent(screen.getByTestId('toggle-syndicate-section'), 'valueChange', false);
    await waitFor(() => expect(update).toHaveBeenCalled());
    expect(await screen.findByText('حدثت مشكلة في الخادم. يرجى المحاولة بعد قليل.')).toBeTruthy();
    await waitFor(() =>
      expect(
        screen.getByText('مُفعّل — تظهر نقابة الأطباء البيطريين في صفحة الأقسام.'),
      ).toBeTruthy(),
    );
    expect(screen.queryByText('تم إخفاء نقابة الأطباء البيطريين من صفحة الأقسام.')).toBeNull();
  });

  it('is no longer on the home-section images screen (it moved to syndicate management)', async () => {
    const read = jest.spyOn(homeSectionsApi, 'adminVisibility');
    renderWithProviders(<AdminHomeSectionsScreen />);
    expect(await screen.findByText('صور أقسام الصفحة الرئيسية')).toBeTruthy();
    expect(screen.queryByTestId('toggle-syndicate-section')).toBeNull();
    expect(read).not.toHaveBeenCalled();
  });

  it('a failed read shows the error state with retry, not a fake "off"', async () => {
    jest.spyOn(homeSectionsApi, 'adminVisibility').mockRejectedValue(serverError());
    renderWithProviders(<SyndicateSectionSwitch />);
    await waitFor(() => expect(homeSectionsApi.adminVisibility).toHaveBeenCalled());
    expect(screen.queryByText('معطّل — نقابة الأطباء البيطريين مخفية من صفحة الأقسام.')).toBeNull();
    expect(screen.queryByTestId('toggle-syndicate-section')).toBeNull();
  });
});
