import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button } from '@/components/actions';
import { useToast } from '@/components/feedback';
import { Input } from '@/components/forms';

import { useSetThreadAiInstruction } from '../hooks';
import type { ThreadKind } from '../types';
import { supportErrorMessage } from '../validation/schemas';

export interface ThreadAiInstructionEditorProps {
  kind: ThreadKind;
  threadId: string;
  value: string | null;
}

/**
 * Admin-only (`ai.settings.manage`): this conversation's OWN AI instruction
 * (`PUT /admin/<slug>/:id/ai-instruction`). Separate from the global saved
 * instruction in the AI settings card — it is added after it for this thread
 * only, and the server never sends it to the creator.
 */
export function ThreadAiInstructionEditor({
  kind,
  threadId,
  value,
}: ThreadAiInstructionEditorProps) {
  const { t } = useTranslation('support');
  const toast = useToast();
  const save = useSetThreadAiInstruction(kind, threadId);
  const [draft, setDraft] = useState(value ?? '');
  useEffect(() => setDraft(value ?? ''), [value]);
  const dirty = draft.trim() !== (value ?? '').trim();

  return (
    <View style={{ rowGap: 6 }}>
      <Input
        label={t('detail.threadInstructionLabel')}
        placeholder={t('detail.threadInstructionPlaceholder')}
        hint={t('detail.threadInstructionHint')}
        value={draft}
        onChangeText={setDraft}
        multiline
        numberOfLines={3}
        maxLength={4000}
      />
      <Button
        label={t('detail.threadInstructionSave')}
        size="sm"
        variant="outline"
        disabled={!dirty || save.isPending}
        loading={save.isPending}
        onPress={() =>
          save.mutate(draft.trim() === '' ? null : draft.trim(), {
            onSuccess: () =>
              toast.show({ tone: 'success', message: t('detail.threadInstructionSaved') }),
            onError: (error) =>
              toast.show({ tone: 'danger', message: supportErrorMessage(error, t) }),
          })
        }
      />
    </View>
  );
}
