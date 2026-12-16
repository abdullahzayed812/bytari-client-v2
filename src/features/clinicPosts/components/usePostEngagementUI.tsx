import { useState, type ReactElement } from 'react';

import { useToast } from '@/components/feedback';

import { clinicPostErrorMessage } from '../errors';
import { useTogglePostLike } from '../hooks';
import type { ClinicPost } from '../types';

import { PostCommentsSheet } from './PostCommentsSheet';

/**
 * Public post engagement wiring shared by the feed, the post page and the
 * clinic-profile preview: the like toggle (optimistic) and one comments sheet.
 * Spread `cardProps(post)` onto a `PostCard`; render `sheet` once.
 */
export function usePostEngagementUI(orgId: string): {
  cardProps: (post: ClinicPost) => { onToggleLike: () => void; onOpenComments: () => void };
  sheet: ReactElement;
} {
  const toast = useToast();
  const like = useTogglePostLike(orgId);
  const [commentsFor, setCommentsFor] = useState<string | null>(null);
  return {
    cardProps: (post) => ({
      onToggleLike: () =>
        like.mutate(
          {
            postId: post.id,
            liked: !post.likedByMe,
            base: {
              likeCount: post.likeCount ?? 0,
              commentCount: post.commentCount ?? 0,
              likedByMe: post.likedByMe === true,
            },
          },
          { onError: (e) => toast.show({ tone: 'danger', message: clinicPostErrorMessage(e) }) },
        ),
      onOpenComments: () => setCommentsFor(post.id),
    }),
    sheet: (
      <PostCommentsSheet
        orgId={orgId}
        postId={commentsFor}
        scope="public"
        onClose={() => setCommentsFor(null)}
      />
    ),
  };
}
