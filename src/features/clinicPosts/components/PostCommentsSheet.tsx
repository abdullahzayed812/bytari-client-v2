import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, ScrollView, TextInput, View } from 'react-native';

import { Avatar } from '@/components/content';
import { ConfirmationDialog, ErrorState, useToast } from '@/components/feedback';
import { BottomSheet } from '@/components/overlays';
import { Text } from '@/components/typography';
import { useTheme } from '@/theme';
import { formatDateTime } from '@/utils/format';

import { clinicPostErrorMessage } from '../errors';
import { usePostCommentMutations, usePostComments } from '../hooks';
import { POST_COMMENT_MAX, type CommentScope, type PostComment } from '../types';

/**
 * A post's comments in a sheet (V36 `bp18.comments` → "إدارة التعليقات").
 *  - `public`: any signed-in user reads, writes and deletes their OWN comments;
 *  - `manage`: the clinic (`organization.post.manage`) reads and deletes any
 *    comment on its post. Every rule is re-checked by the server.
 */
export function PostCommentsSheet({
  orgId,
  postId,
  scope,
  onClose,
}: {
  orgId: string;
  /** null → closed. */
  postId: string | null;
  scope: CommentScope;
  onClose: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation('clinicDashboard');
  const { t: tc } = useTranslation('common');
  const toast = useToast();
  const q = usePostComments(orgId, postId, scope, postId !== null);
  const m = usePostCommentMutations(orgId, postId, scope);
  const [draft, setDraft] = useState('');
  const [confirm, setConfirm] = useState<PostComment | null>(null);

  const send = () => {
    const body = draft.trim();
    if (!body || m.add.isPending) return;
    m.add.mutate(body, {
      onSuccess: () => setDraft(''),
      onError: (e) => toast.show({ tone: 'danger', message: clinicPostErrorMessage(e) }),
    });
  };
  const canDelete = (c: PostComment) => scope === 'manage' || c.mine;

  return (
    <BottomSheet
      visible={postId !== null}
      onClose={onClose}
      title={scope === 'manage' ? t('posts.manageCommentsTitle') : t('posts.commentsTitle')}
      titleColor="#087b58"
    >
      <View style={{ rowGap: 10 }} testID="post-comments-sheet">
        {q.isLoading ? (
          <ActivityIndicator color="#087b58" style={{ marginVertical: 24 }} />
        ) : q.error ? (
          <ErrorState error={q.error} onRetry={() => void q.refetch()} />
        ) : (
          <ScrollView style={{ maxHeight: 420 }} contentContainerStyle={{ rowGap: 8 }}>
            {q.comments.length === 0 ? (
              <Text style={{ textAlign: 'center', color: '#74877e', paddingVertical: 20 }}>
                {t('posts.commentsEmpty')}
              </Text>
            ) : (
              q.comments.map((c) => (
                <View
                  key={c.id}
                  testID={`post-comment-${c.id}`}
                  style={{
                    padding: 12,
                    backgroundColor: '#fff',
                    borderWidth: 1,
                    borderColor: '#e0e8e4',
                    borderRadius: 15,
                    rowGap: 6,
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', columnGap: 10 }}>
                    <Avatar uri={c.author.avatarUrl} name={c.author.name || '—'} size={36} />
                    <View style={{ flex: 1 }}>
                      <Text weight="bold" numberOfLines={1} style={{ fontSize: 13 }}>
                        {c.author.name || '—'}
                      </Text>
                      <Text style={{ fontSize: 10, color: '#74877e', marginTop: 2 }}>
                        {formatDateTime(c.createdAt)}
                      </Text>
                    </View>
                    {canDelete(c) ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={t('posts.deleteComment')}
                        onPress={() => setConfirm(c)}
                        hitSlop={8}
                        testID={`post-comment-delete-${c.id}`}
                        style={({ pressed }) => ({
                          borderRadius: 8,
                          backgroundColor: '#fdecec',
                          paddingVertical: 6,
                          paddingHorizontal: 8,
                          opacity: pressed ? 0.7 : 1,
                        })}
                      >
                        <Ionicons name="trash-outline" size={15} color="#c43d3d" />
                      </Pressable>
                    ) : null}
                  </View>
                  <Text style={{ fontSize: 13, lineHeight: 22 }}>{c.body}</Text>
                </View>
              ))
            )}
            {q.hasNextPage ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => void q.fetchNextPage()}
                disabled={q.isFetchingNextPage}
                style={{ alignSelf: 'center', padding: 8 }}
              >
                <Text weight="bold" style={{ color: '#087b58', fontSize: 12 }}>
                  {t('posts.loadMoreComments')}
                </Text>
              </Pressable>
            ) : null}
          </ScrollView>
        )}

        {scope === 'public' ? (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'flex-end',
              columnGap: 8,
              borderTopWidth: 1,
              borderTopColor: '#edf0ee',
              paddingTop: 10,
            }}
          >
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder={t('posts.commentPh')}
              placeholderTextColor="#9aa9a2"
              maxLength={POST_COMMENT_MAX}
              multiline
              accessibilityLabel={t('posts.commentPh')}
              testID="post-comment-input"
              style={{
                flex: 1,
                minHeight: 42,
                maxHeight: 110,
                borderWidth: 1,
                borderColor: '#e0e8e4',
                borderRadius: 12,
                paddingHorizontal: 12,
                paddingVertical: 10,
                fontSize: 13,
                color: theme.colors.textPrimary,
                textAlign: 'auto',
              }}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('posts.send')}
              disabled={!draft.trim() || m.add.isPending}
              onPress={send}
              testID="post-comment-send"
              style={({ pressed }) => ({
                height: 42,
                paddingHorizontal: 16,
                borderRadius: 12,
                backgroundColor: '#087b58',
                alignItems: 'center',
                justifyContent: 'center',
                opacity: !draft.trim() || m.add.isPending || pressed ? 0.6 : 1,
              })}
            >
              {m.add.isPending ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text weight="bold" style={{ color: '#fff', fontSize: 13 }}>
                  {t('posts.send')}
                </Text>
              )}
            </Pressable>
          </View>
        ) : null}
      </View>

      <ConfirmationDialog
        visible={confirm !== null}
        title={t('posts.deleteCommentTitle')}
        message={t('posts.deleteCommentBody')}
        confirmLabel={t('posts.deleteComment')}
        cancelLabel={tc('actions.cancel')}
        destructive
        loading={m.remove.isPending}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          if (!confirm) return;
          m.remove.mutate(confirm.id, {
            onSuccess: () => {
              setConfirm(null);
              toast.show({ tone: 'success', message: t('posts.commentDeleted') });
            },
            onError: (e) => {
              setConfirm(null);
              toast.show({ tone: 'danger', message: clinicPostErrorMessage(e) });
            },
          });
        }}
      />
    </BottomSheet>
  );
}
