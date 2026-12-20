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

/** Design greens (V36 posts) + the clinic-reply tint. */
const G = {
  brand: '#087b58',
  muted: '#74877e',
  line: '#e0e8e4',
  soft: '#eef8f3',
  softLine: '#bfe3d2',
};

/**
 * A post's comments in a sheet (V36 `bp18.comments` → "إدارة التعليقات").
 *  - `public`: any signed-in user reads, writes and deletes their OWN comments;
 *  - `manage`: the clinic (`organization.post.manage`) reads and deletes any
 *    comment on its post, and replies to a comment ("رد") — the reply is
 *    published under the CLINIC's name and logo, not the member's.
 * Replies hang under their comment, tinted and tagged "رد العيادة", so they
 * never read as an ordinary comment. Every rule is re-checked by the server.
 */
export function PostCommentsSheet({
  orgId,
  postId,
  scope,
  onClose,
  clinicName,
}: {
  orgId: string;
  /** null → closed. */
  postId: string | null;
  scope: CommentScope;
  onClose: () => void;
  /** Shown in the reply hint ("يُنشر الرد باسم …") — manage scope. */
  clinicName?: string;
}) {
  const theme = useTheme();
  const { t } = useTranslation('clinicDashboard');
  const { t: tc } = useTranslation('common');
  const toast = useToast();
  const q = usePostComments(orgId, postId, scope, postId !== null);
  const m = usePostCommentMutations(orgId, postId, scope);
  const [draft, setDraft] = useState('');
  const [confirm, setConfirm] = useState<PostComment | null>(null);
  // "رد" — the comment the clinic is answering (manage scope only).
  const [replyTo, setReplyTo] = useState<PostComment | null>(null);
  const [replyDraft, setReplyDraft] = useState('');

  const send = () => {
    const body = draft.trim();
    if (!body || m.add.isPending) return;
    m.add.mutate(body, {
      onSuccess: () => setDraft(''),
      onError: (e) => toast.show({ tone: 'danger', message: clinicPostErrorMessage(e) }),
    });
  };
  const sendReply = () => {
    const body = replyDraft.trim();
    if (!replyTo || !body || m.reply.isPending) return;
    m.reply.mutate(
      { commentId: replyTo.id, body },
      {
        onSuccess: () => {
          setReplyDraft('');
          setReplyTo(null);
          toast.show({ tone: 'success', message: t('posts.replySent') });
        },
        onError: (e) => toast.show({ tone: 'danger', message: clinicPostErrorMessage(e) }),
      },
    );
  };
  const canDelete = (c: PostComment) => scope === 'manage' || c.mine;
  const close = () => {
    setReplyTo(null);
    setReplyDraft('');
    onClose();
  };

  const bubble = (c: PostComment, nested: boolean) => {
    const asClinic = c.authorKind === 'ORGANIZATION';
    return (
      <View
        key={c.id}
        testID={`post-comment-${c.id}`}
        style={{
          padding: 12,
          backgroundColor: asClinic ? G.soft : '#fff',
          borderWidth: 1,
          borderColor: asClinic ? G.softLine : G.line,
          borderRadius: 15,
          rowGap: 6,
          marginStart: nested ? 22 : 0,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', columnGap: 10 }}>
          <Avatar uri={c.author.avatarUrl} name={c.author.name || '—'} size={nested ? 30 : 36} />
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', columnGap: 6 }}>
              <Text weight="bold" numberOfLines={1} style={{ fontSize: 13, flexShrink: 1 }}>
                {c.author.name || '—'}
              </Text>
              {asClinic ? (
                <View
                  testID={`post-comment-clinic-${c.id}`}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    columnGap: 3,
                    backgroundColor: G.brand,
                    borderRadius: 999,
                    paddingHorizontal: 7,
                    paddingVertical: 2,
                  }}
                >
                  <Ionicons name="shield-checkmark" size={11} color="#fff" />
                  <Text weight="bold" style={{ fontSize: 10, color: '#fff' }}>
                    {t('posts.clinicReply')}
                  </Text>
                </View>
              ) : null}
            </View>
            <Text style={{ fontSize: 10, color: G.muted, marginTop: 2 }}>
              {formatDateTime(c.createdAt)}
            </Text>
          </View>
          {scope === 'manage' && !nested ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('posts.reply')}
              onPress={() => {
                setReplyTo(c);
                setReplyDraft('');
              }}
              hitSlop={8}
              testID={`post-comment-reply-${c.id}`}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                columnGap: 4,
                borderRadius: 8,
                backgroundColor: replyTo?.id === c.id ? G.brand : '#e6f4ee',
                paddingVertical: 6,
                paddingHorizontal: 9,
                opacity: pressed ? 0.7 : 1,
              })}
            >
              <Ionicons
                name="arrow-undo-outline"
                size={14}
                color={replyTo?.id === c.id ? '#fff' : G.brand}
              />
              <Text
                weight="bold"
                style={{ fontSize: 11, color: replyTo?.id === c.id ? '#fff' : G.brand }}
              >
                {t('posts.reply')}
              </Text>
            </Pressable>
          ) : null}
          {canDelete(c) ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={asClinic ? t('posts.deleteReply') : t('posts.deleteComment')}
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
    );
  };

  const composer = (p: {
    value: string;
    onChange: (v: string) => void;
    placeholder: string;
    sendLabel: string;
    pending: boolean;
    onSend: () => void;
    testID: string;
  }) => (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', columnGap: 8 }}>
      <TextInput
        value={p.value}
        onChangeText={p.onChange}
        placeholder={p.placeholder}
        placeholderTextColor="#9aa9a2"
        maxLength={POST_COMMENT_MAX}
        multiline
        accessibilityLabel={p.placeholder}
        testID={`${p.testID}-input`}
        style={{
          flex: 1,
          minHeight: 42,
          maxHeight: 110,
          borderWidth: 1,
          borderColor: G.line,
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
        accessibilityLabel={p.sendLabel}
        disabled={!p.value.trim() || p.pending}
        onPress={p.onSend}
        testID={`${p.testID}-send`}
        style={({ pressed }) => ({
          height: 42,
          paddingHorizontal: 16,
          borderRadius: 12,
          backgroundColor: G.brand,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: !p.value.trim() || p.pending || pressed ? 0.6 : 1,
        })}
      >
        {p.pending ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text weight="bold" style={{ color: '#fff', fontSize: 13 }}>
            {p.sendLabel}
          </Text>
        )}
      </Pressable>
    </View>
  );

  return (
    <BottomSheet
      visible={postId !== null}
      onClose={close}
      title={scope === 'manage' ? t('posts.manageCommentsTitle') : t('posts.commentsTitle')}
      titleColor={G.brand}
    >
      <View style={{ rowGap: 10 }} testID="post-comments-sheet">
        {q.isLoading ? (
          <ActivityIndicator color={G.brand} style={{ marginVertical: 24 }} />
        ) : q.error ? (
          <ErrorState error={q.error} onRetry={() => void q.refetch()} />
        ) : (
          <ScrollView style={{ maxHeight: 420 }} contentContainerStyle={{ rowGap: 8 }}>
            {q.comments.length === 0 ? (
              <Text style={{ textAlign: 'center', color: G.muted, paddingVertical: 20 }}>
                {t('posts.commentsEmpty')}
              </Text>
            ) : (
              q.comments.map((c) => (
                <View key={c.id} style={{ rowGap: 6 }}>
                  {bubble(c, false)}
                  {(c.replies ?? []).map((r) => bubble(r, true))}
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
                <Text weight="bold" style={{ color: G.brand, fontSize: 12 }}>
                  {t('posts.loadMoreComments')}
                </Text>
              </Pressable>
            ) : null}
          </ScrollView>
        )}

        {scope === 'public' ? (
          <View style={{ borderTopWidth: 1, borderTopColor: '#edf0ee', paddingTop: 10 }}>
            {composer({
              value: draft,
              onChange: setDraft,
              placeholder: t('posts.commentPh'),
              sendLabel: t('posts.send'),
              pending: m.add.isPending,
              onSend: send,
              testID: 'post-comment',
            })}
          </View>
        ) : replyTo ? (
          <View
            testID="post-reply-composer"
            style={{ borderTopWidth: 1, borderTopColor: '#edf0ee', paddingTop: 10, rowGap: 8 }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', columnGap: 8 }}>
              <Ionicons name="arrow-undo-outline" size={15} color={G.brand} />
              <View style={{ flex: 1 }}>
                <Text weight="bold" numberOfLines={1} style={{ fontSize: 12 }}>
                  {t('posts.replyingTo', { name: replyTo.author.name || '—' })}
                </Text>
                <Text style={{ fontSize: 11, color: G.muted }}>
                  {clinicName
                    ? t('posts.replyAs', { clinic: clinicName })
                    : t('posts.replyAsClinic')}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('posts.cancelReply')}
                onPress={() => setReplyTo(null)}
                hitSlop={8}
                testID="post-reply-cancel"
              >
                <Ionicons name="close" size={18} color={G.muted} />
              </Pressable>
            </View>
            {composer({
              value: replyDraft,
              onChange: setReplyDraft,
              placeholder: t('posts.replyPh'),
              sendLabel: t('posts.replySend'),
              pending: m.reply.isPending,
              onSend: sendReply,
              testID: 'post-reply',
            })}
          </View>
        ) : null}
      </View>

      <ConfirmationDialog
        visible={confirm !== null}
        title={t('posts.deleteCommentTitle')}
        message={t('posts.deleteCommentBody')}
        confirmLabel={
          confirm?.authorKind === 'ORGANIZATION' ? t('posts.deleteReply') : t('posts.deleteComment')
        }
        cancelLabel={tc('actions.cancel')}
        destructive
        loading={m.remove.isPending}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          if (!confirm) return;
          m.remove.mutate(confirm, {
            onSuccess: () => {
              if (replyTo?.id === confirm.id) setReplyTo(null);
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
