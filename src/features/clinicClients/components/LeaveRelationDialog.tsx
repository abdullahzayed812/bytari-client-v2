import { useTranslation } from 'react-i18next';

import { ConfirmationDialog, useToast } from '@/components/feedback';
import { useMyAccount } from '@/features/clientAccounts/hooks';
import { useSalesMoney } from '@/features/sales/money';

import { clinicClientErrorMessage } from '../errors';
import { useMyClinicRelationMutations } from '../hooks';
import type { ClientRelation } from '../types';

/**
 * "مغادرة العيادة / المكتب" — the confirmation shared by the relation page and
 * the info page. When the seller shares "الديون", the outstanding debt is
 * stated (V17: leaving does not cancel it); otherwise nothing is guessed.
 */
export function LeaveRelationDialog({
  relation: r,
  visible,
  onClose,
  onLeft,
}: {
  relation: ClientRelation;
  visible: boolean;
  onClose: () => void;
  onLeft?: () => void;
}) {
  const { t } = useTranslation('clinicClients');
  const { t: ta } = useTranslation('clientAccounts');
  const { t: tc } = useTranslation('common');
  const toast = useToast();
  const money = useSalesMoney();
  const { leave } = useMyClinicRelationMutations();
  const isOffice = r.kind === 'CUSTOMER';
  const debtShared = r.sections.some((s) => s.key === 'debt');
  const account = useMyAccount(r.relationId, visible && debtShared);
  const balance = account.data?.balance;
  // Whole dinars as a string; a credit ("-…") or zero is not a debt.
  const owes = balance !== undefined && /^\d+$/.test(balance) && BigInt(balance) > 0n;
  const debtLine =
    debtShared && balance !== undefined
      ? owes
        ? t('viewer.leaveDebt', { amount: money(balance) })
        : t('viewer.leaveNoDebt')
      : null;
  const body = isOffice ? ta('offices.leaveBody') : t('viewer.leaveBody');

  return (
    <ConfirmationDialog
      visible={visible}
      title={isOffice ? ta('offices.leaveTitle') : t('viewer.leaveTitle')}
      message={debtLine ? `${body}\n\n${debtLine}` : body}
      confirmLabel={isOffice ? ta('offices.leave') : t('viewer.leave')}
      cancelLabel={tc('actions.cancel')}
      destructive
      loading={leave.isPending}
      onCancel={onClose}
      onConfirm={() =>
        leave.mutate(r.relationId, {
          onSuccess: () => {
            onClose();
            toast.show({ tone: 'success', message: t('viewer.left') });
            onLeft?.();
          },
          onError: (e) => {
            onClose();
            toast.show({ tone: 'danger', message: clinicClientErrorMessage(e) });
          },
        })
      }
    />
  );
}
