import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView } from 'react-native';

import { Button } from '@/components/actions';
import { Card } from '@/components/content';
import { Alert, useToast } from '@/components/feedback';
import { Input } from '@/components/forms';
import { BottomSheet } from '@/components/overlays';
import { Caption, Text } from '@/components/typography';
import { clinicClientErrorMessage } from '@/features/clinicClients/errors';
import type { AccountLookupResult } from '@/features/clinicClients/types';
import { useTheme } from '@/theme';

import { officeCustomersApi } from '../api';
import { useOfficeCustomerMutations } from '../hooks';

/**
 * "ربط بالتطبيق" — find the customer's account by its exact email / phone and
 * send a link request on THIS file. Nothing links until the customer accepts;
 * the file id (and so the account and its history) never changes.
 */
export function LinkCustomerSheet({
  visible,
  onClose,
  organizationId,
  clientId,
}: {
  visible: boolean;
  onClose: () => void;
  organizationId: string;
  clientId: string;
}) {
  const theme = useTheme();
  const { t } = useTranslation('clientAccounts');
  const toast = useToast();
  const m = useOfficeCustomerMutations(organizationId);
  const [query, setQuery] = useState('');
  const [result, setResult] = useState<AccountLookupResult | null>(null);
  const [looking, setLooking] = useState(false);

  useEffect(() => {
    if (visible) {
      setQuery('');
      setResult(null);
    }
  }, [visible]);

  const lookup = async () => {
    if (!query.trim()) return;
    setLooking(true);
    try {
      setResult(await officeCustomersApi.lookupAccount(organizationId, query.trim()));
    } catch (e) {
      toast.show({ tone: 'danger', message: clinicClientErrorMessage(e) });
    } finally {
      setLooking(false);
    }
  };
  const other = result?.existing && result.existing.id !== clientId;
  const send = () => {
    if (!result?.account) return;
    m.requestLink.mutate(
      { userId: result.account.id, clientId },
      {
        onSuccess: () => {
          toast.show({ tone: 'success', message: t('customers.profile.linkSent') });
          onClose();
        },
        onError: (e) => toast.show({ tone: 'danger', message: clinicClientErrorMessage(e) }),
      },
    );
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('customers.profile.linkTitle')}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ rowGap: theme.spacing.md }}
      >
        <Caption>{t('customers.profile.linkHint')}</Caption>
        <Input
          placeholder={t('customers.profile.lookupPlaceholder')}
          value={query}
          onChangeText={(v) => {
            setQuery(v);
            setResult(null);
          }}
          autoCapitalize="none"
          autoCorrect={false}
          testID="link-query"
        />
        <Button
          label={t('customers.profile.lookup')}
          variant="outline"
          leftIcon="search"
          loading={looking}
          disabled={looking || !query.trim()}
          onPress={() => void lookup()}
        />
        {result && !result.account ? (
          <Alert tone="warning" message={t('customers.profile.notFound')} />
        ) : null}
        {result?.account ? (
          <Card variant="outlined" padding="md">
            <Text variant="bodyStrong">{result.account.name}</Text>
          </Card>
        ) : null}
        {other ? <Alert tone="warning" message={t('customers.profile.alreadyHere')} /> : null}
        {result?.account && !other ? (
          <Button
            label={t('customers.profile.sendLink')}
            leftIcon="link-outline"
            loading={m.requestLink.isPending}
            disabled={m.requestLink.isPending}
            onPress={send}
            testID="link-send"
          />
        ) : null}
      </ScrollView>
    </BottomSheet>
  );
}
