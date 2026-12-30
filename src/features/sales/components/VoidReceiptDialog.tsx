import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button } from '@/components/actions';
import { useToast } from '@/components/feedback';
import { Input } from '@/components/forms';
import { Modal } from '@/components/overlays';
import { Text } from '@/components/typography';
import { useTheme } from '@/theme';

import { salesErrorMessage } from '../errors';
import { useSalesMutations } from '../hooks';
import type { Receipt } from '../types';

/**
 * "حذف الوصل" — a receipt is never removed: the server voids it once (stock
 * back, open debt credited, the paid part reported as refunded) and keeps it
 * in the history marked "ملغى". A reason is required for the audit trail.
 */
export function VoidReceiptDialog({
  visible,
  onClose,
  organizationId,
  receipt,
}: {
  visible: boolean;
  onClose: () => void;
  organizationId: string;
  receipt: Receipt;
}) {
  const theme = useTheme();
  const { t } = useTranslation('sales');
  const { t: tc } = useTranslation('common');
  const toast = useToast();
  const { voidReceipt } = useSalesMutations(organizationId);
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  useEffect(() => {
    if (visible) {
      setReason('');
      setTouched(false);
    }
  }, [visible]);

  const ok = reason.trim().length > 0;
  const confirm = () => {
    setTouched(true);
    if (!ok) return;
    voidReceipt.mutate(
      { receiptId: receipt.id, reason: reason.trim() },
      {
        onSuccess: () => {
          toast.show({ tone: 'success', message: t('receipt.deleted', { no: receipt.receiptNo }) });
          onClose();
        },
        onError: (e) => toast.show({ tone: 'danger', message: salesErrorMessage(e) }),
      },
    );
  };

  return (
    <Modal
      visible={visible}
      onClose={onClose}
      title={t('receipt.deleteTitle', { no: receipt.receiptNo })}
      dismissable={!voidReceipt.isPending}
    >
      <Text variant="body" color="textSecondary">
        {t('receipt.deleteBody')}
      </Text>
      <Input
        label={t('receipt.deleteReason')}
        value={reason}
        onChangeText={setReason}
        maxLength={500}
        multiline
        error={touched && !ok ? t('form.required') : undefined}
        testID="receipt-void-reason"
      />
      <View
        style={{ flexDirection: 'row', columnGap: theme.spacing.md, marginTop: theme.spacing.sm }}
      >
        <Button
          label={tc('actions.cancel')}
          variant="ghost"
          onPress={onClose}
          disabled={voidReceipt.isPending}
          fullWidth
        />
        <Button
          label={t('receipt.deleteConfirm')}
          variant="danger"
          onPress={confirm}
          loading={voidReceipt.isPending}
          fullWidth
          testID="receipt-void-confirm"
        />
      </View>
    </Modal>
  );
}
