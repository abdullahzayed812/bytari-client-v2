import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Avatar, Icon } from '@/components/content';
import { EmptyState, ErrorState, Loading } from '@/components/feedback';
import { SearchInput } from '@/components/forms';
import { Row } from '@/components/layout';
import { Caption, Text } from '@/components/typography';
import { Routes } from '@/constants/routes';
import { AnimalCodeScannerModal } from '@/features/animals/components/AnimalCodeScannerModal';
import { lookupMissMessage } from '@/features/clinicClients/lookupMiss';
import type { AccountLookupResult, ClinicClient } from '@/features/clinicClients/types';
import { classifyClinicCode } from '@/features/clinicDashboard/clinicCode';
import { useDebouncedValue } from '@/hooks';
import type { ApiError } from '@/services/api';
import { useTheme } from '@/theme';

import { officeCustomerKeys, officeCustomersApi } from '../api';
import { useOfficeCustomers } from '../hooks';

import { CustomerFormSheet } from './CustomerFormSheet';

const SHOWN = 5;

/**
 * Office dashboard customer search (under "التنبيهات"): one box + the camera,
 * read by the SAME classifier as the clinic search.
 *
 *  - Text searches this office's customers (active and archived) by name /
 *    phone / linked account ID, server-side.
 *  - An account ID or profile QR (`bytari-user:…`) the office's own list
 *    doesn't match is looked up as an app account: one already on file opens
 *    that file; a new one offers "إضافة كزبون" (no customer approval).
 *  - A field / animal ID or a farm join QR is named as such, never guessed.
 *  - A scan landing on exactly one customer opens the profile directly.
 */
export function OfficeCustomerSearch({
  organizationId,
  canManage,
}: {
  organizationId: string;
  canManage: boolean;
}) {
  const theme = useTheme();
  const { t } = useTranslation('veterinaryOfficeDashboard');
  const { t: tAcc } = useTranslation('clientAccounts');
  const [term, setTerm] = useState('');
  const [scanning, setScanning] = useState(false);
  const [fromScan, setFromScan] = useState(false);
  const [adding, setAdding] = useState<string | null>(null);
  const trimmed = term.trim();
  const active = trimmed.length > 0;
  const settled = useDebouncedValue(trimmed);
  const pending = settled !== trimmed && !fromScan;
  const current = fromScan ? trimmed : settled;

  const code = useMemo(
    () => classifyClinicCode(current, fromScan ? 'scanned' : 'typed'),
    [current, fromScan],
  );
  const isAccountCode = code.type === 'user' || code.type === 'any';
  const otherKind =
    code.type === 'field' || code.type === 'pet' || code.type === 'farmJoin'
      ? code.type === 'farmJoin'
        ? 'farmJoin'
        : code.type
      : null;
  const searchTerm = isAccountCode ? code.code : code.type === 'text' ? code.text : '';
  const listEnabled = active && !pending && searchTerm.length > 0;

  const own = useOfficeCustomers(organizationId, { search: searchTerm, enabled: listEnabled });
  const archived = useOfficeCustomers(organizationId, {
    archived: true,
    search: searchTerm,
    enabled: listEnabled,
  });
  const listsBusy = pending || (listEnabled && (own.isLoading || archived.isLoading));
  const listsError = own.error ?? archived.error ?? null;
  const hits = listEnabled ? [...own.customers, ...archived.customers] : [];

  // An account ID the office's own list doesn't match → the app account.
  const lookup = useQuery<AccountLookupResult, ApiError>({
    queryKey: [...officeCustomerKeys.org(organizationId), 'lookup', searchTerm],
    queryFn: () => officeCustomersApi.lookupAccount(organizationId, searchTerm),
    enabled: listEnabled && isAccountCode && !listsBusy && !listsError && hits.length === 0,
    staleTime: 10_000,
  });
  const looking = isAccountCode && hits.length === 0 && !listsBusy && lookup.isFetching;

  const open = (clientId: string) =>
    router.push(Routes.officeCustomerDetail(organizationId, clientId) as never);
  const clear = () => {
    setTerm('');
    setFromScan(false);
  };

  // A scan that lands on exactly one customer (own list, or the account's file) opens it.
  const existingId = lookup.data?.existing?.id ?? null;
  useEffect(() => {
    if (!fromScan || listsBusy || looking) return;
    const id = hits.length === 1 ? hits[0]!.id : hits.length === 0 ? existingId : null;
    if (id) {
      clear();
      open(id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fromScan, listsBusy, looking, own.customers, archived.customers, existingId]);

  const body = () => {
    if (otherKind) {
      return (
        <EmptyState
          icon="help-circle-outline"
          title={lookupMissMessage({ reason: 'WRONG_KIND', kind: otherKind }, 'account')}
        />
      );
    }
    if (code.type === 'unknown') {
      return <EmptyState icon="help-circle-outline" title={t('customerSearch.unknownCode')} />;
    }
    if (listsError) {
      return (
        <ErrorState
          error={listsError}
          onRetry={() => {
            void own.refetch();
            void archived.refetch();
          }}
        />
      );
    }
    if (listsBusy) return <Loading label={t('customerSearch.searching')} />;
    if (hits.length > 0) {
      return hits
        .slice(0, SHOWN)
        .map((c) => <CustomerHit key={c.id} customer={c} onPress={() => open(c.id)} />);
    }
    if (!isAccountCode) {
      return (
        <EmptyState
          icon="search-outline"
          title={t('customerSearch.noResults')}
          message={t('customerSearch.noResultsHint')}
        />
      );
    }
    if (lookup.isError) {
      return <ErrorState error={lookup.error} onRetry={() => void lookup.refetch()} />;
    }
    if (looking || !lookup.data) return <Loading label={t('customerSearch.searching')} />;
    const { account, existing, miss } = lookup.data;
    if (!account) {
      return <EmptyState icon="person-outline" title={lookupMissMessage(miss, 'account')} />;
    }
    return (
      <HitRow
        name={account.name}
        typeLabel={existing ? t('customerSearch.customer') : t('customerSearch.account')}
        detail={[
          account.publicCode ? `ID ${account.publicCode}` : null,
          existing ? null : t('customerSearch.notAdded'),
        ]
          .filter(Boolean)
          .join(' · ')}
        onPress={existing ? () => open(existing.id) : undefined}
        action={
          !existing && canManage ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={tAcc('customers.addFlow.addCta')}
              onPress={() => setAdding(searchTerm)}
              testID="office-search-add"
              style={{
                paddingHorizontal: 12,
                paddingVertical: 7,
                borderRadius: 12,
                backgroundColor: '#087d62',
              }}
            >
              <Text weight="bold" style={{ color: '#fff', fontSize: 13 }}>
                {tAcc('customers.addFlow.addCta')}
              </Text>
            </Pressable>
          ) : undefined
        }
      />
    );
  };

  return (
    <View style={{ rowGap: theme.spacing.md, marginTop: 12 }} testID="office-customer-search">
      <Text weight="bold" style={{ fontSize: 15, color: theme.colors.textPrimary }}>
        {t('customerSearch.title')}
      </Text>
      <Row gap="sm" align="center">
        <View style={{ flex: 1 }}>
          <SearchInput
            value={term}
            onChangeText={(v) => {
              setFromScan(false);
              setTerm(v);
            }}
            onClear={clear}
            placeholder={t('customerSearch.placeholder')}
            accessibilityLabel={t('customerSearch.placeholder')}
            fieldStyle={{
              borderRadius: 15,
              minHeight: 46,
              borderColor: '#e4ebe7',
              backgroundColor: '#fff',
            }}
          />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('customerSearch.scan')}
          onPress={() => setScanning(true)}
          testID="office-search-scan"
          style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.94 : 1 }] })}
        >
          <LinearGradient
            colors={['#087d62', '#075b50']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{
              width: 46,
              height: 46,
              borderRadius: 14,
              alignItems: 'center',
              justifyContent: 'center',
              borderWidth: 1,
              borderColor: '#08634f',
            }}
          >
            <Ionicons name="qr-code-outline" size={22} color="#fff" />
          </LinearGradient>
        </Pressable>
      </Row>

      {!active ? (
        <Caption color="textMuted">{t('customerSearch.hint')}</Caption>
      ) : (
        <View style={{ rowGap: theme.spacing.sm }}>
          <Row justify="space-between" align="center">
            <Text variant="bodyStrong">{t('customerSearch.results')}</Text>
            <Text variant="label" color="primary" onPress={clear}>
              {t('customerSearch.clear')}
            </Text>
          </Row>
          {body()}
        </View>
      )}

      <AnimalCodeScannerModal
        visible={scanning}
        onClose={() => setScanning(false)}
        onScanned={(scanned) => {
          setScanning(false);
          setFromScan(true);
          setTerm(scanned.trim());
        }}
      />
      <CustomerFormSheet
        visible={adding !== null}
        onClose={() => setAdding(null)}
        organizationId={organizationId}
        initialMode="registered"
        initialQuery={adding ?? undefined}
        onSaved={(c) => {
          clear();
          open(c.id);
        }}
      />
    </View>
  );
}

function CustomerHit({ customer, onPress }: { customer: ClinicClient; onPress: () => void }) {
  const { t } = useTranslation('veterinaryOfficeDashboard');
  const { t: tAcc } = useTranslation('clientAccounts');
  const code = customer.linkStatus === 'LINKED' ? customer.linkedUser?.publicCode : null;
  return (
    <HitRow
      testID={`office-search-customer-${customer.id}`}
      photoUrl={customer.photoUrl ?? null}
      name={customer.displayName}
      typeLabel={
        customer.customerType
          ? tAcc(`customers.types.${customer.customerType}`)
          : t('customerSearch.customer')
      }
      detail={[
        code ? `ID ${code}` : null,
        customer.phone ? `‎${customer.phone}` : null,
        customer.archivedAt ? t('customerSearch.archived') : null,
      ]
        .filter(Boolean)
        .join(' · ')}
      onPress={onPress}
    />
  );
}

/** The clinic search's `.record` row: avatar, name, a type chip and one detail line. */
function HitRow({
  photoUrl,
  name,
  typeLabel,
  detail,
  onPress,
  action,
  testID,
}: {
  photoUrl?: string | null;
  name: string;
  typeLabel: string;
  detail?: string | null;
  onPress?: () => void;
  action?: React.ReactNode;
  testID?: string;
}) {
  const theme = useTheme();
  const content = (
    <Row gap="md" align="center">
      <Avatar uri={photoUrl ?? null} name={name} size="avatarMd" />
      <View style={{ flex: 1, rowGap: 2 }}>
        <Text variant="bodyStrong" numberOfLines={1}>
          {name}
        </Text>
        <Row gap="xs" style={{ flexWrap: 'wrap' }}>
          <View
            style={{
              paddingHorizontal: theme.spacing.sm,
              paddingVertical: 1,
              borderRadius: theme.radius.pill,
              backgroundColor: theme.colors.primarySoft,
            }}
          >
            <Caption color="primary">{typeLabel}</Caption>
          </View>
          {detail ? <Caption numberOfLines={1}>{detail}</Caption> : null}
        </Row>
      </View>
      {action ??
        (onPress ? <Icon name="chevron-back" directional size="iconSm" color="textMuted" /> : null)}
    </Row>
  );
  const style = {
    padding: theme.spacing.md,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e4ebe7',
    backgroundColor: theme.colors.surface,
  };
  return onPress ? (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={name}
      onPress={onPress}
      style={style}
    >
      {content}
    </Pressable>
  ) : (
    <View testID={testID} style={style}>
      {content}
    </View>
  );
}
