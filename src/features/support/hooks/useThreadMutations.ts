import { useMutation, useQueryClient, type UseMutationResult } from '@tanstack/react-query';

import { supportKeys, threadApi } from '../api';
import type {
  CreateConsultationInput,
  CreateInquiryInput,
  CreateSupportInput,
  SendMessageInput,
  Thread,
  ThreadKind,
  ThreadMessage,
} from '../types';

/**
 * Consultation / Inquiry mutations. No optimistic updates (§29) — mutate →
 * server success → invalidate the narrowest prefix. The backend derives the
 * creator, the responder identity and the message `source`.
 */

export function useCreateThread(
  kind: ThreadKind,
): UseMutationResult<
  Thread,
  unknown,
  CreateConsultationInput | CreateInquiryInput | CreateSupportInput
> {
  const qc = useQueryClient();
  return useMutation({
    mutationKey: ['support', kind, 'create'],
    mutationFn: (input) => threadApi(kind).create(input),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: supportKeys.myLists(kind) });
    },
  });
}

export function useSendMessage(
  kind: ThreadKind,
  threadId: string,
): UseMutationResult<ThreadMessage, unknown, SendMessageInput> {
  const qc = useQueryClient();
  return useMutation({
    mutationKey: ['support', kind, 'send', threadId],
    mutationFn: (input) => threadApi(kind).sendMessage(threadId, input),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: supportKeys.messages(kind, threadId) });
      void qc.invalidateQueries({ queryKey: supportKeys.detail(kind, threadId) });
      void qc.invalidateQueries({ queryKey: supportKeys.myLists(kind) });
      void qc.invalidateQueries({ queryKey: supportKeys.adminLists(kind) });
    },
  });
}

export function useCloseThread(
  kind: ThreadKind,
  threadId: string,
): UseMutationResult<Thread, unknown, void> {
  const qc = useQueryClient();
  return useMutation({
    mutationKey: ['support', kind, 'close', threadId],
    mutationFn: () => threadApi(kind).close(threadId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: supportKeys.detail(kind, threadId) });
      void qc.invalidateQueries({ queryKey: supportKeys.myLists(kind) });
      void qc.invalidateQueries({ queryKey: supportKeys.adminLists(kind) });
    },
  });
}

/** Admin: reopen a closed AI thread so the conversation (and the AI) can continue. */
export function useReopenThread(
  kind: ThreadKind,
  threadId: string,
): UseMutationResult<Thread, unknown, void> {
  const qc = useQueryClient();
  return useMutation({
    mutationKey: ['support', kind, 'reopen', threadId],
    mutationFn: () => threadApi(kind).reopen(threadId),
    onSuccess: (data) => {
      qc.setQueryData(supportKeys.detail(kind, threadId), data);
      void qc.invalidateQueries({ queryKey: supportKeys.detail(kind, threadId) });
      void qc.invalidateQueries({ queryKey: supportKeys.myLists(kind) });
      void qc.invalidateQueries({ queryKey: supportKeys.adminLists(kind) });
    },
  });
}

/** Admin: set / clear this conversation's own AI instruction (`null` clears). */
export function useSetThreadAiInstruction(
  kind: ThreadKind,
  threadId: string,
): UseMutationResult<Thread, unknown, string | null> {
  const qc = useQueryClient();
  return useMutation({
    mutationKey: ['support', kind, 'ai-instruction', threadId],
    mutationFn: (aiInstruction) => threadApi(kind).setAiInstruction(threadId, aiInstruction),
    onSuccess: (data) => {
      qc.setQueryData(supportKeys.detail(kind, threadId), data);
    },
  });
}

export function useSetSenderBlocked(
  kind: ThreadKind,
  threadId: string,
): UseMutationResult<Thread, unknown, { blocked: boolean }> {
  const qc = useQueryClient();
  return useMutation({
    mutationKey: ['support', kind, 'block', threadId],
    mutationFn: ({ blocked }) => threadApi(kind).setSenderBlocked(threadId, blocked),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: supportKeys.detail(kind, threadId) });
    },
  });
}
