import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, View } from 'react-native';

import { TextButton } from '@/components/actions';
import { Icon } from '@/components/content';
import {
  ConfirmationDialog,
  EmptyState,
  ErrorState,
  Loading,
  SkeletonText,
  useToast,
} from '@/components/feedback';
import { ChatKeyboardView, Row, SafeAreaScreen, Section } from '@/components/layout';
import { AppHeader } from '@/components/navigation';
import { Caption } from '@/components/typography';
import { Routes } from '@/constants/routes';
import { useAuth, useCapabilities } from '@/hooks';
import { ApiError } from '@/services/api';
import { useTheme } from '@/theme';

import {
  MessageBubble,
  MessageComposer,
  ThreadAiInstructionEditor,
  ThreadStatusBadge,
} from '../components';
import { SUPPORT_KIND_META, kindFromSlug } from '../constants';
import {
  useCloseThread,
  useReopenThread,
  useSendMessage,
  useSetSenderBlocked,
  useThread,
  useThreadMessages,
  useThreadAttachmentProvider,
  useThreadRealtime,
} from '../hooks';
import { supportErrorMessage } from '../validation/schemas';

/**
 * Route `/support/[kind]/[threadId]`. A message thread — creator ↔ responder.
 * Live via the existing realtime transport (`useThreadRealtime`); post-send
 * invalidation is the fallback. Responder (supervisor / admin) actions
 * (Close / Block sender) show only when the caller has the backend permission,
 * and the backend re-checks every call. An Admin (`<kind>.reopen`) can REOPEN a
 * closed AI thread — same thread, full history — so the AI keeps answering
 * until it is closed again, and (`ai.settings.manage`) set an extra AI
 * instruction for this conversation only.
 */
export default function ThreadDetailScreen() {
  const theme = useTheme();
  const { t } = useTranslation('support');
  const toast = useToast();
  const { user } = useAuth();
  const caps = useCapabilities();
  const { kind: slug, threadId } = useLocalSearchParams<{ kind: string; threadId: string }>();
  const kind = kindFromSlug(slug) ?? 'CONSULTATION';
  const meta = SUPPORT_KIND_META[kind];
  const id = threadId ?? '';

  const canRespond = caps.isAdmin || caps.can(meta.respondPerm);
  const canClose = caps.isAdmin || caps.can(meta.closePerm);
  const canReopen = meta.reopenPerm !== null && (caps.isAdmin || caps.can(meta.reopenPerm));
  const canManageAi = kind !== 'SUPPORT' && (caps.isAdmin || caps.can('ai.settings.manage'));

  // The relationship-scoped route serves creator AND responder (supervisor /
  // admin) — a non-participant gets 404. No need for the `/admin/<slug>/:id`
  // variant here.
  const threadQ = useThread(kind, id);
  const msgQ = useThreadMessages(kind, id);
  useThreadRealtime(kind, id, { enabled: Boolean(id) });

  const send = useSendMessage(kind, id);
  const attachmentProvider = useThreadAttachmentProvider(kind);
  const close = useCloseThread(kind, id);
  const block = useSetSenderBlocked(kind, id);
  const reopen = useReopenThread(kind, id);
  const [sendError, setSendError] = useState<string | null>(null);
  const [confirmClose, setConfirmClose] = useState(false);
  const [confirmReopen, setConfirmReopen] = useState(false);
  const [showInstruction, setShowInstruction] = useState(false);
  const listRef = useRef<FlatList>(null);

  // Opening the thread's messages marks its alerts read server-side — refresh
  // the bell badge / inbox once the first page arrives.
  const qc = useQueryClient();
  const loaded = msgQ.isSuccess;
  useEffect(() => {
    if (loaded) void qc.invalidateQueries({ queryKey: ['notifications'] });
  }, [loaded, qc, id]);

  const thread = threadQ.data;
  const isCreator = Boolean(thread && user && thread.createdByUserId === user.id);
  // Close / block are management actions: never shown on the asker's own
  // thread, even when the asker also holds a supervisor permission — except
  // for an ADMIN (the server allows it), so an Admin testing the AI on their own
  // consultation can reopen and close it again.
  const threadClosed = thread?.status === 'CLOSED';
  const showClose = canClose && !threadClosed && (!isCreator || caps.isAdmin);
  const showReopen = canReopen && threadClosed;
  const showBlock = canRespond && !isCreator;
  const showManage = showClose || showReopen || showBlock || canManageAi;

  const notFound =
    threadQ.error instanceof ApiError &&
    (threadQ.error.status === 404 || threadQ.error.status === 403);
  if (notFound) {
    return (
      <SafeAreaScreen>
        <AppHeader title={t(`kind.${kind}`)} showBack />
        <EmptyState
          icon="lock-closed-outline"
          title={t('detail.notFoundTitle')}
          message={t('detail.notFoundBody')}
          actionLabel={t('detail.back')}
          onAction={() => router.replace(Routes.support(meta.slug))}
        />
      </SafeAreaScreen>
    );
  }
  if (threadQ.isError) {
    return (
      <SafeAreaScreen>
        <AppHeader title={t(`kind.${kind}`)} showBack />
        <ErrorState error={threadQ.error} onRetry={() => void threadQ.refetch()} />
      </SafeAreaScreen>
    );
  }

  const closed = thread?.status === 'CLOSED';
  const composerDisabledReason = closed
    ? t('detail.closedNotice')
    : isCreator && thread?.senderBlocked
      ? t('detail.blockedNotice')
      : null;

  const onSend = (body: string, imageKeys?: string[]): void => {
    setSendError(null);
    send.mutate(
      { body, imageKeys },
      {
        onSuccess: () => setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 50),
        onError: (error) => setSendError(supportErrorMessage(error, t)),
      },
    );
  };

  return (
    <SafeAreaScreen>
      <AppHeader
        title={t(`kind.${kind}`)}
        showBack
        right={thread ? <ThreadStatusBadge status={thread.status} size="md" /> : undefined}
      />

      <ChatKeyboardView>
        {thread ? (
          <View
            style={{
              paddingHorizontal: theme.screenPadding,
              paddingVertical: theme.spacing.sm,
              borderBottomWidth: 1,
              borderBottomColor: theme.colors.border,
            }}
          >
            <Row gap="sm" wrap align="center">
              {thread.animalId ? (
                <Row gap="xs" align="center">
                  <Icon name="paw-outline" size="iconXs" color="textSecondary" />
                  <Caption>{t('detail.hasAnimal')}</Caption>
                </Row>
              ) : null}
              {thread.aiResponded ? (
                <Row gap="xs" align="center">
                  <Icon name="shield-checkmark-outline" size="iconXs" color="textSecondary" />
                  <Caption>{t('detail.aiReplied')}</Caption>
                </Row>
              ) : null}
              {thread.aiContinued && !closed && !isCreator ? (
                <Row gap="xs" align="center">
                  <Icon name="refresh-outline" size="iconXs" color="success" />
                  <Caption color="success">{t('detail.aiContinued')}</Caption>
                </Row>
              ) : null}
            </Row>

            {showManage ? (
              <Row gap="lg" wrap style={{ marginTop: theme.spacing.xs }}>
                {showReopen ? (
                  <TextButton
                    label={t('detail.reopenCta')}
                    icon="lock-open-outline"
                    disabled={reopen.isPending}
                    onPress={() => setConfirmReopen(true)}
                  />
                ) : null}
                {showClose ? (
                  <TextButton
                    label={t('detail.closeCta')}
                    icon="checkmark-done-outline"
                    disabled={close.isPending}
                    onPress={() => setConfirmClose(true)}
                  />
                ) : null}
                {showBlock ? (
                  <TextButton
                    label={thread.senderBlocked ? t('detail.unblockCta') : t('detail.blockCta')}
                    icon={thread.senderBlocked ? 'volume-high-outline' : 'volume-mute-outline'}
                    tone={thread.senderBlocked ? undefined : 'danger'}
                    disabled={block.isPending}
                    onPress={() =>
                      block.mutate(
                        { blocked: !thread.senderBlocked },
                        {
                          onError: (error) =>
                            toast.show({
                              tone: 'danger',
                              message: supportErrorMessage(error, t),
                            }),
                        },
                      )
                    }
                  />
                ) : null}
                {canManageAi ? (
                  <TextButton
                    label={t('detail.threadInstructionLabel')}
                    icon={showInstruction ? 'chevron-up-outline' : 'sparkles-outline'}
                    onPress={() => setShowInstruction((v) => !v)}
                  />
                ) : null}
              </Row>
            ) : null}
            {canManageAi && showInstruction ? (
              <View style={{ marginTop: theme.spacing.sm }}>
                <ThreadAiInstructionEditor
                  kind={kind}
                  threadId={thread.id}
                  value={thread.aiInstruction ?? null}
                />
              </View>
            ) : null}
          </View>
        ) : null}

        {msgQ.isLoading ? (
          <Section spacing="xl">
            <SkeletonText lines={6} />
          </Section>
        ) : msgQ.isError ? (
          <View style={{ paddingHorizontal: theme.screenPadding, paddingTop: theme.spacing.md }}>
            <ErrorState error={msgQ.error} onRetry={() => void msgQ.refetch()} />
          </View>
        ) : (
          <FlatList
            ref={listRef}
            data={msgQ.messages}
            keyExtractor={(m) => m.id}
            renderItem={({ item }) => (
              <MessageBubble
                message={item}
                currentUserId={user?.id ?? null}
                linkSender={!isCreator}
              />
            )}
            ListEmptyComponent={<EmptyState icon={meta.icon} title={t('detail.noMessages')} />}
            ListFooterComponent={
              msgQ.isFetchingNextPage ? <Loading label={t('common.loadingMore')} /> : null
            }
            onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
            // The keyboard / a growing composer shrinks the list: keep the latest message in view.
            onLayout={() => listRef.current?.scrollToEnd({ animated: false })}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{
              padding: theme.screenPadding,
              rowGap: theme.spacing.md,
              flexGrow: 1,
            }}
            onEndReachedThreshold={0.3}
            onEndReached={() => {
              if (msgQ.hasNextPage && !msgQ.isFetchingNextPage) void msgQ.fetchNextPage();
            }}
          />
        )}

        {isCreator || canRespond ? (
          <MessageComposer
            disabledReason={
              canRespond && !isCreator && closed ? t('detail.closedNotice') : composerDisabledReason
            }
            sending={send.isPending}
            error={sendError}
            onSend={onSend}
            attachmentProvider={attachmentProvider}
          />
        ) : null}
      </ChatKeyboardView>

      <ConfirmationDialog
        visible={confirmClose}
        title={t('detail.closeConfirmTitle')}
        message={t('detail.closeConfirmBody')}
        confirmLabel={t('detail.closeCta')}
        cancelLabel={t('common.cancel')}
        destructive
        loading={close.isPending}
        onConfirm={() => {
          setConfirmClose(false);
          close.mutate(undefined, {
            onSuccess: () => toast.show({ tone: 'success', message: t('detail.closed') }),
            onError: (error) =>
              toast.show({ tone: 'danger', message: supportErrorMessage(error, t) }),
          });
        }}
        onCancel={() => setConfirmClose(false)}
      />

      <ConfirmationDialog
        visible={confirmReopen}
        title={t('detail.reopenConfirmTitle')}
        message={t('detail.reopenConfirmBody')}
        confirmLabel={t('detail.reopenCta')}
        cancelLabel={t('common.cancel')}
        loading={reopen.isPending}
        onConfirm={() => {
          setConfirmReopen(false);
          reopen.mutate(undefined, {
            onSuccess: () => toast.show({ tone: 'success', message: t('detail.reopened') }),
            onError: (error) =>
              toast.show({ tone: 'danger', message: supportErrorMessage(error, t) }),
          });
        }}
        onCancel={() => setConfirmReopen(false)}
      />
    </SafeAreaScreen>
  );
}
