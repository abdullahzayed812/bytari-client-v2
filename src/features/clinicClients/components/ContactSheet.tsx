import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Linking, View } from 'react-native';

import { Button } from '@/components/actions';
import { useToast } from '@/components/feedback';
import { BottomSheet } from '@/components/overlays';
import { Caption } from '@/components/typography';
import { Routes } from '@/constants/routes';
import { useStartConversation } from '@/features/chat';
import { apiErrorMessage } from '@/lib';
import { useTheme } from '@/theme';

/**
 * "تواصل": a direct call and the app chat. The chat reuses the existing
 * organization conversation (`POST /organizations/:id/conversations`) — with
 * `targetUserId` from the clinic side, without it from the client side.
 */
export function ContactSheet({
  visible,
  onClose,
  organizationId,
  phone,
  targetUserId,
  chatAvailable,
}: {
  visible: boolean;
  onClose: () => void;
  organizationId: string;
  phone: string | null;
  /** Clinic side: the linked account / field owner. Omit on the client side. */
  targetUserId?: string | null;
  chatAvailable: boolean;
}) {
  const theme = useTheme();
  const { t } = useTranslation('clinicClients');
  const toast = useToast();
  const start = useStartConversation();

  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('contact.title')}>
      <View style={{ rowGap: theme.spacing.md }}>
        {phone ? (
          <Button
            // LRM keeps a leading "+" on the left inside RTL text.
            label={`${t('contact.call')} · \u200E${phone}`}
            leftIcon="call-outline"
            variant="outline"
            onPress={() => void Linking.openURL(`tel:${phone.replace(/\s+/g, '')}`)}
          />
        ) : (
          <Caption>{t('contact.noPhone')}</Caption>
        )}
        {chatAvailable ? (
          <Button
            label={t('contact.chat')}
            leftIcon="chatbubble-ellipses-outline"
            loading={start.isPending}
            onPress={() =>
              start.mutate(
                { organizationId, ...(targetUserId ? { targetUserId } : {}) },
                {
                  onSuccess: (c) => {
                    onClose();
                    router.push(Routes.chatThread(c.id));
                  },
                  onError: (e) => toast.show({ tone: 'danger', message: apiErrorMessage(e) }),
                },
              )
            }
          />
        ) : (
          <Caption>{t('contact.chatNeedsLink')}</Caption>
        )}
      </View>
    </BottomSheet>
  );
}
