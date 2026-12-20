import { i18n } from '@/i18n';
import { fireEvent, renderWithProviders, screen, waitFor } from '@/test-utils/render';
import { resetRouterMock } from '@/test-utils/routerMock';

import { clinicPostsApi } from '../api';
import { PostCommentsSheet } from '../components/PostCommentsSheet';
import type { PostComment } from '../types';

jest.mock('expo-router', () => require('@/test-utils/routerMock').expoRouter);

const userComment: PostComment = {
  id: 'c1',
  postId: 'p1',
  parentId: null,
  authorKind: 'USER',
  author: { userId: 'u9', organizationId: null, name: 'علي حسن', avatarUrl: null },
  body: 'متى حملة التلقيح القادمة؟',
  createdAt: '2026-12-18T10:00:00.000Z',
  mine: false,
};
const clinicReply: PostComment = {
  id: 'r1',
  postId: 'p1',
  parentId: 'c1',
  authorKind: 'ORGANIZATION',
  author: { userId: null, organizationId: 'c1', name: 'عيادة الرحمة', avatarUrl: null },
  body: 'يوم الأحد القادم.',
  createdAt: '2026-12-18T11:00:00.000Z',
  mine: false,
};
const page = (items: PostComment[]) => ({ items, total: items.length, page: 1, totalPages: 1 });

describe('Clinic post comments — replies as the clinic', () => {
  const comments = jest.spyOn(clinicPostsApi, 'comments');
  const reply = jest.spyOn(clinicPostsApi, 'replyAsClinic');
  beforeEach(() => {
    resetRouterMock();
    comments.mockReset();
    reply.mockReset();
  });
  afterEach(async () => {
    await i18n.changeLanguage('ar');
  });

  it('manage: "رد" opens the composer, says it publishes as the clinic, and posts to the reply API', async () => {
    comments.mockResolvedValue(page([{ ...userComment, replies: [] }]));
    reply.mockResolvedValue(clinicReply);
    renderWithProviders(
      <PostCommentsSheet
        orgId="c1"
        postId="p1"
        scope="manage"
        clinicName="عيادة الرحمة"
        onClose={jest.fn()}
      />,
    );
    await waitFor(() => expect(screen.getByTestId('post-comment-c1')).toBeOnTheScreen());
    expect(comments).toHaveBeenCalledWith('c1', 'p1', 'manage', expect.anything());
    expect(screen.queryByTestId('post-reply-composer')).toBeNull();

    fireEvent.press(screen.getByTestId('post-comment-reply-c1'));
    expect(screen.getByText('الرد على علي حسن')).toBeOnTheScreen();
    expect(screen.getByText('يُنشر الرد باسم عيادة الرحمة')).toBeOnTheScreen();
    fireEvent.changeText(screen.getByTestId('post-reply-input'), '  يوم الأحد القادم.  ');
    fireEvent.press(screen.getByTestId('post-reply-send'));
    await waitFor(() => expect(reply).toHaveBeenCalledWith('c1', 'p1', 'c1', 'يوم الأحد القادم.'));
    // Only the text goes out — never a name or an organization chosen by the app.
    expect(reply.mock.calls[0]).toHaveLength(4);
    await waitFor(() => expect(screen.queryByTestId('post-reply-composer')).toBeNull());
  });

  it('shows a clinic reply nested and tagged "رد العيادة"; a reply has no "رد" of its own', async () => {
    comments.mockResolvedValue(page([{ ...userComment, replies: [clinicReply] }]));
    renderWithProviders(
      <PostCommentsSheet orgId="c1" postId="p1" scope="manage" onClose={jest.fn()} />,
    );
    await waitFor(() => expect(screen.getByTestId('post-comment-r1')).toBeOnTheScreen());
    expect(screen.getByTestId('post-comment-clinic-r1')).toHaveTextContent(/رد العيادة/);
    // The user's comment carries no clinic tag.
    expect(screen.queryByTestId('post-comment-clinic-c1')).toBeNull();
    expect(screen.getByTestId('post-comment-r1')).toHaveTextContent(/عيادة الرحمة/);
    expect(screen.queryByTestId('post-comment-reply-r1')).toBeNull();
    // The clinic may remove its own reply from the dashboard.
    expect(screen.getByTestId('post-comment-delete-r1')).toBeOnTheScreen();
  });

  it('public: no reply action; the clinic reply is shown but never deletable by the viewer', async () => {
    comments.mockResolvedValue(page([{ ...userComment, mine: true, replies: [clinicReply] }]));
    renderWithProviders(
      <PostCommentsSheet orgId="c1" postId="p1" scope="public" onClose={jest.fn()} />,
    );
    await waitFor(() => expect(screen.getByTestId('post-comment-r1')).toBeOnTheScreen());
    expect(screen.queryByTestId('post-comment-reply-c1')).toBeNull();
    expect(screen.getByTestId('post-comment-delete-c1')).toBeOnTheScreen();
    expect(screen.queryByTestId('post-comment-delete-r1')).toBeNull();
    expect(screen.getByTestId('post-comment-clinic-r1')).toBeOnTheScreen();
  });

  it('English: the reply labels and the clinic tag', async () => {
    await i18n.changeLanguage('en');
    comments.mockResolvedValue(page([{ ...userComment, replies: [clinicReply] }]));
    renderWithProviders(
      <PostCommentsSheet
        orgId="c1"
        postId="p1"
        scope="manage"
        clinicName="Rahma Clinic"
        onClose={jest.fn()}
      />,
    );
    await waitFor(() => expect(screen.getByTestId('post-comment-clinic-r1')).toBeOnTheScreen());
    expect(screen.getByTestId('post-comment-clinic-r1')).toHaveTextContent(/Clinic reply/);
    fireEvent.press(screen.getByTestId('post-comment-reply-c1'));
    expect(screen.getByText('The reply is published as Rahma Clinic')).toBeOnTheScreen();
  });
});
