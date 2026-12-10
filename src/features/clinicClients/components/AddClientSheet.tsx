import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Button } from '@/components/actions';
import { Card, Icon, type IconName } from '@/components/content';
import { Alert, useToast } from '@/components/feedback';
import { Input } from '@/components/forms';
import { Row } from '@/components/layout';
import { BottomSheet } from '@/components/overlays';
import { Caption, Text } from '@/components/typography';
import { FarmQrScannerModal } from '@/features/farmShared/components/FarmQrScannerModal';
import { ApiError } from '@/services/api';
import { useTheme } from '@/theme';

import { clinicClientsApi } from '../api';
import { clinicClientErrorMessage } from '../errors';
import { parseFieldQrPayload } from '../fieldQr';
import { useClinicClientMutations } from '../hooks';
import type {
  AccountLookupResult,
  ClinicClient,
  ClinicClientKind,
  FarmLookupResult,
} from '../types';

type Step = 'choose' | 'account' | 'field';

/**
 * "إضافة مربي" / "إضافة حقل". Breeders: an existing Baytari account (exact
 * email / phone → link request the account owner approves) or a manual record.
 * Fields: an existing farm by its public field ID or QR (→ owner approves).
 * `linkClientId` links an existing manual breeder record to an account.
 */
export function AddClientSheet({
  visible,
  onClose,
  organizationId,
  kind,
  linkClientId,
  onManual,
  onDone,
}: {
  visible: boolean;
  onClose: () => void;
  organizationId: string;
  kind: ClinicClientKind;
  linkClientId?: string;
  onManual?: () => void;
  onDone?: (client: ClinicClient) => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation('clinicClients');
  const toast = useToast();
  const m = useClinicClientMutations(organizationId);

  const [step, setStep] = useState<Step>('choose');
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [account, setAccount] = useState<AccountLookupResult | null>(null);
  const [farm, setFarm] = useState<FarmLookupResult | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [scanning, setScanning] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setStep(kind === 'FIELD' ? 'field' : linkClientId ? 'account' : 'choose');
    setQuery('');
    setAccount(null);
    setFarm(null);
    setNotFound(false);
  }, [visible, kind, linkClientId]);

  const fail = (e: unknown) => toast.show({ tone: 'danger', message: clinicClientErrorMessage(e) });

  const searchAccount = async () => {
    if (!query.trim()) return;
    setSearching(true);
    setNotFound(false);
    setAccount(null);
    try {
      const res = await clinicClientsApi.lookupAccount(organizationId, query.trim());
      setAccount(res);
      setNotFound(!res.account);
    } catch (e) {
      fail(e);
    } finally {
      setSearching(false);
    }
  };

  const searchFarm = async (code: string) => {
    if (!code.trim()) return;
    setSearching(true);
    setNotFound(false);
    setFarm(null);
    try {
      const res = await clinicClientsApi.lookupFarm(organizationId, code.trim());
      setFarm(res);
      setNotFound(!res.farm);
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) setNotFound(true);
      else fail(e);
    } finally {
      setSearching(false);
    }
  };

  const finish = (client: ClinicClient, message: string) => {
    toast.show({ tone: 'success', message });
    onDone?.(client);
    onClose();
  };

  const title =
    kind === 'FIELD'
      ? t('add.fieldTitle')
      : linkClientId
        ? t('add.linkTitle')
        : t('add.breederTitle');

  return (
    <BottomSheet visible={visible} onClose={onClose} title={title}>
      <View style={{ rowGap: theme.spacing.md }}>
        {step === 'choose' ? (
          <>
            <Caption>{t('add.choose', { what: t('kinds.BREEDER.one') })}</Caption>
            <Option
              icon="search-outline"
              title={t('add.searchAccount')}
              hint={t('add.searchAccountHint')}
              onPress={() => setStep('account')}
            />
            <Option
              icon="create-outline"
              title={t('add.manual')}
              hint={t('add.manualHint')}
              onPress={() => {
                onClose();
                onManual?.();
              }}
            />
          </>
        ) : null}

        {step === 'account' ? (
          <>
            <Input
              label={t('add.accountQuery')}
              accessibilityLabel={t('add.accountQuery')}
              value={query}
              onChangeText={setQuery}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
              onSubmitEditing={() => void searchAccount()}
            />
            <Button
              label={t('add.search')}
              variant="outline"
              loading={searching}
              onPress={() => void searchAccount()}
            />
            {notFound ? <Alert tone="warning" message={t('add.notFound')} /> : null}
            {account?.account ? (
              <Card variant="outlined" padding="md">
                <Row gap="md">
                  <Icon name="person-circle-outline" size="iconLg" color="primary" />
                  <Text variant="bodyStrong" style={{ flex: 1 }}>
                    {account.account.name}
                  </Text>
                </Row>
                {blocks(account.existing) && account.existing!.id !== linkClientId ? (
                  <View style={{ marginTop: theme.spacing.sm }}>
                    <Alert tone="info" message={t('add.existing')} />
                  </View>
                ) : (
                  <View style={{ marginTop: theme.spacing.md }}>
                    <Button
                      label={t('add.sendRequest')}
                      loading={m.requestBreederLink.isPending}
                      onPress={() =>
                        m.requestBreederLink.mutate(
                          {
                            userId: account.account!.id,
                            ...(linkClientId ? { clientId: linkClientId } : {}),
                          },
                          { onSuccess: (c) => finish(c, t('add.requestSent')), onError: fail },
                        )
                      }
                    />
                  </View>
                )}
              </Card>
            ) : null}
          </>
        ) : null}

        {step === 'field' ? (
          <>
            <Option
              icon="qr-code-outline"
              title={t('add.scanFarm')}
              hint={t('add.scanFarmHint')}
              onPress={() => setScanning(true)}
            />
            <Input
              label={t('add.farmCode')}
              accessibilityLabel={t('add.farmCode')}
              hint={t('add.farmCodeHint')}
              value={query}
              onChangeText={(v) => setQuery(v.toUpperCase())}
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={12}
              returnKeyType="search"
              onSubmitEditing={() => void searchFarm(query)}
            />
            <Button
              label={t('add.search')}
              variant="outline"
              loading={searching}
              onPress={() => void searchFarm(query)}
            />
            {notFound ? <Alert tone="warning" message={t('add.farmNotFound')} /> : null}
            {farm?.farm ? (
              <Card variant="outlined" padding="md">
                <Row gap="md">
                  <Icon name="leaf-outline" size="iconLg" color="primary" />
                  <View style={{ flex: 1 }}>
                    <Text variant="bodyStrong">{farm.farm.name}</Text>
                    <Caption>{t('farmId', { code: farm.farm.publicCode })}</Caption>
                    {farm.farm.species ? <Caption>{farm.farm.species}</Caption> : null}
                  </View>
                </Row>
                {blocks(farm.existing) ? (
                  <View style={{ marginTop: theme.spacing.sm }}>
                    <Alert tone="info" message={t('add.farmExisting')} />
                  </View>
                ) : (
                  <View style={{ marginTop: theme.spacing.md }}>
                    <Button
                      label={t('add.sendRequest')}
                      loading={m.requestFieldLink.isPending}
                      onPress={() =>
                        m.requestFieldLink.mutate(
                          { farmCode: farm.farm!.publicCode },
                          { onSuccess: (c) => finish(c, t('add.fieldRequestSent')), onError: fail },
                        )
                      }
                    />
                  </View>
                )}
              </Card>
            ) : null}
            <FarmQrScannerModal
              visible={scanning}
              title={t('add.scanFarm')}
              parse={parseFieldQrPayload}
              onClose={() => setScanning(false)}
              onInvalid={() => toast.show({ tone: 'warning', message: t('add.farmNotFound') })}
              onScanned={(code) => {
                setScanning(false);
                setQuery(code);
                void searchFarm(code);
              }}
            />
          </>
        ) : null}
      </View>
    </BottomSheet>
  );
}

/** Already linked / awaiting approval — anything else may be (re-)requested; the server decides. */
function blocks(existing: { linkStatus: string } | null | undefined): boolean {
  return Boolean(
    existing && (existing.linkStatus === 'LINKED' || existing.linkStatus === 'PENDING'),
  );
}

function Option({
  icon,
  title,
  hint,
  onPress,
}: {
  icon: IconName;
  title: string;
  hint: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        columnGap: theme.spacing.md,
        padding: theme.spacing.md,
        borderRadius: theme.radius.lg,
        borderWidth: 1,
        borderColor: theme.colors.border,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <Icon name={icon} size="iconLg" color="primary" />
      <View style={{ flex: 1 }}>
        <Text variant="bodyStrong">{title}</Text>
        <Caption>{hint}</Caption>
      </View>
      <Icon name="chevron-forward" directional size="iconSm" color="textMuted" />
    </Pressable>
  );
}
