import { organizationsApi } from '@/features/organizations/api';
import { fireEvent, renderWithProviders, screen, waitFor } from '@/test-utils/render';
import { resetRouterMock, routerMock, setSearchParams } from '@/test-utils/routerMock';

import { clinicPostsApi } from '../api';
import { LatestPostCard } from '../components/LatestPostCard';
import ClinicPostsManageScreen from '../screens/ClinicPostsManageScreen';
import type { ClinicPost } from '../types';

jest.mock('expo-router', () => require('@/test-utils/routerMock').expoRouter);

const post = (over: Partial<ClinicPost> = {}): ClinicPost => ({
  id: 'p1',
  organizationId: 'c1',
  author: { organizationId: 'c1', name: 'عيادة الرحمة', logoUrl: null },
  title: 'أسبوع التلقيح',
  body: 'نلقح الأغنام طوال الأسبوع.',
  status: 'PUBLISHED',
  pinned: false,
  viewCount: 3,
  publishedAt: '2026-12-15T10:00:00.000Z',
  createdAt: '2026-12-15T10:00:00.000Z',
  updatedAt: '2026-12-15T10:00:00.000Z',
  media: [],
  ...over,
});
const clinic = (myRole: string, myPermissions?: string[]) =>
  ({
    id: 'c1',
    type: 'CLINIC',
    name: 'عيادة الرحمة',
    myRole,
    myPermissions,
    details: { logoUrl: null },
  }) as never;

describe('ClinicPostsManageScreen (V36 إدارة المنشورات)', () => {
  const get = jest.spyOn(organizationsApi, 'get');
  const list = jest.spyOn(clinicPostsApi, 'list');
  const create = jest.spyOn(clinicPostsApi, 'create');
  const pin = jest.spyOn(clinicPostsApi, 'pin');
  const update = jest.spyOn(clinicPostsApi, 'update');
  beforeEach(() => {
    resetRouterMock();
    setSearchParams({ organizationId: 'c1' });
    get.mockReset().mockResolvedValue(clinic('OWNER'));
    list.mockReset().mockResolvedValue({
      items: [post(), post({ id: 'p2', title: 'مسودة', status: 'DRAFT', publishedAt: null })],
      page: 1,
      total: 2,
      totalPages: 1,
      stats: { published: 1, drafts: 1, pinned: 0 },
    });
    create.mockReset().mockResolvedValue(post({ id: 'p3' }));
    pin.mockReset().mockResolvedValue(post({ pinned: true }));
    update.mockReset().mockResolvedValue(post({ id: 'p2' }));
  });

  it('shows the hero stats, tabs and cards with per-status actions', async () => {
    renderWithProviders(<ClinicPostsManageScreen />);
    await waitFor(() => expect(screen.getByText('أسبوع التلقيح')).toBeOnTheScreen());
    expect(screen.getByText('منشورات العيادة')).toBeOnTheScreen();
    expect(screen.getByTestId('post-pin-p1')).toBeOnTheScreen();
    expect(screen.getByTestId('post-publish-p2')).toBeOnTheScreen();
    expect(list).toHaveBeenCalledWith('c1', expect.objectContaining({ filter: 'ALL' }));
    fireEvent.press(screen.getByTestId('posts-tab-DRAFT'));
    await waitFor(() =>
      expect(list).toHaveBeenCalledWith('c1', expect.objectContaining({ filter: 'DRAFT' })),
    );
  });

  it('pins a published post and publishes a draft through the API', async () => {
    renderWithProviders(<ClinicPostsManageScreen />);
    await waitFor(() => expect(screen.getByTestId('post-pin-p1')).toBeOnTheScreen());
    fireEvent.press(screen.getByTestId('post-pin-p1'));
    await waitFor(() => expect(pin).toHaveBeenCalledWith('c1', 'p1', true));
    fireEvent.press(screen.getByTestId('post-publish-p2'));
    await waitFor(() => expect(update).toHaveBeenCalledWith('c1', 'p2', { status: 'PUBLISHED' }));
  });

  it('creates a post from the editor (text only) and refuses an empty one locally', async () => {
    renderWithProviders(<ClinicPostsManageScreen />);
    await waitFor(() => expect(screen.getByTestId('posts-new')).toBeOnTheScreen());
    fireEvent.press(screen.getByTestId('posts-new'));
    fireEvent.press(screen.getByTestId('post-publish'));
    await waitFor(() =>
      expect(screen.getByText('اكتب عنواناً أو نصاً أو أضف مرفقاً.')).toBeOnTheScreen(),
    );
    expect(create).not.toHaveBeenCalled();
    fireEvent.changeText(screen.getByTestId('post-body'), 'مرحباً بكم');
    fireEvent.press(screen.getByTestId('post-save-draft'));
    await waitFor(() =>
      expect(create).toHaveBeenCalledWith('c1', {
        title: null,
        body: 'مرحباً بكم',
        status: 'DRAFT',
        media: [],
      }),
    );
  });

  it('a staff member without the grant sees no posts and no request', async () => {
    get.mockResolvedValue(clinic('STAFF', ['clinic.client.read']));
    renderWithProviders(<ClinicPostsManageScreen />);
    await waitFor(() =>
      expect(screen.getByText('لا تملك صلاحية إدارة منشورات هذه العيادة.')).toBeOnTheScreen(),
    );
    expect(list).not.toHaveBeenCalled();
  });
});

describe('LatestPostCard (clinic profile, above the products)', () => {
  const publicList = jest.spyOn(clinicPostsApi, 'publicList');
  beforeEach(() => resetRouterMock());

  it('previews the latest post with "عرض الكل" → the full feed, and opens the post', async () => {
    publicList.mockReset().mockResolvedValue({ items: [post()], page: 1, total: 5, totalPages: 5 });
    renderWithProviders(<LatestPostCard organizationId="c1" />);
    await waitFor(() => expect(screen.getByText('أسبوع التلقيح')).toBeOnTheScreen());
    expect(screen.getByText('المنشورات (5)')).toBeOnTheScreen();
    expect(publicList).toHaveBeenCalledWith('c1', { page: 1, pageSize: 1 });
    fireEvent.press(screen.getByTestId('clinic-posts-view-all'));
    expect(routerMock.push).toHaveBeenCalledWith('/(app)/clinic-posts/c1');
    fireEvent.press(screen.getByLabelText('أسبوع التلقيح'));
    expect(routerMock.push).toHaveBeenCalledWith('/(app)/clinic-posts/c1/p1');
  });

  it('renders nothing without published posts', async () => {
    publicList.mockReset().mockResolvedValue({ items: [], page: 1, total: 0, totalPages: 0 });
    renderWithProviders(<LatestPostCard organizationId="c1" />);
    await waitFor(() => expect(publicList).toHaveBeenCalled());
    expect(screen.queryByTestId('clinic-latest-post')).toBeNull();
  });
});
