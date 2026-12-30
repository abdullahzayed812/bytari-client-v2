import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Avatar, Icon } from '@/components/content';
import { EmptyState, ErrorState, Loading, useToast } from '@/components/feedback';
import { SearchInput } from '@/components/forms';
import { Row } from '@/components/layout';
import { Caption, Text } from '@/components/typography';
import { Routes } from '@/constants/routes';
import { AnimalCard } from '@/features/animals/components/AnimalCard';
import { AnimalCodeScannerModal } from '@/features/animals/components/AnimalCodeScannerModal';
import { useOrganizationAnimalSearch } from '@/features/animals/hooks';
import { clinicClientErrorMessage } from '@/features/clinicClients/errors';
import { useClinicClientMutations, useClinicClients } from '@/features/clinicClients/hooks';
import type { ClinicClient } from '@/features/clinicClients/types';
import { useDebouncedValue } from '@/hooks';
import { useTheme } from '@/theme';

import { classifyClinicCode, type ClinicCode } from '../clinicCode';
import {
  useClinicCodeResolve,
  type ClinicCodeHit,
  type ClinicSearchCaps,
} from '../useClinicCodeResolve';

const SHOWN_PER_GROUP = 5;

/**
 * Clinic Dashboard search (V36 "البحث عن حيوان أو مربي أو حقل"): one box and
 * one scanner for the clinic's animals, breeders and fields.
 *
 *  - Typing searches the clinic's OWN pets, breeders and fields (server-side,
 *    debounced) by name / phone / ID.
 *  - An ID (typed, or any QR) is classified by {@link classifyClinicCode} —
 *    the same rules for both — and, when the clinic's own lists have no
 *    match, resolved against every type it may name: any registered pet,
 *    an app account (→ add as breeder) or a farm (→ add as field). A code
 *    matching several types lists them all, labelled; nothing is guessed.
 *  - A scan that resolves to exactly ONE openable result opens it directly.
 */
export function ClinicSearch({
  organizationId,
  canOpen,
  canViewAnimals = true,
  canViewClients = false,
  canManageClients = false,
}: {
  organizationId: string;
  /** Operational clinic (active, not expired) — opening by ID / scanning is allowed. */
  canOpen: boolean;
  canViewAnimals?: boolean;
  canViewClients?: boolean;
  canManageClients?: boolean;
}) {
  const theme = useTheme();
  const toast = useToast();
  const { t } = useTranslation('clinicDashboard');
  const caps: ClinicSearchCaps = { canOpen, canViewAnimals, canViewClients, canManageClients };
  const [term, setTerm] = useState('');
  const [scanning, setScanning] = useState(false);
  /** The settled term came from the camera → open a single result directly. */
  const [fromScan, setFromScan] = useState(false);
  const trimmed = term.trim();
  const active = trimmed.length > 0;
  const settled = useDebouncedValue(trimmed);
  const pending = settled !== trimmed && !fromScan;
  const current = fromScan ? trimmed : settled;

  const code: ClinicCode = useMemo(
    () => classifyClinicCode(current, fromScan ? 'scanned' : 'typed'),
    [current, fromScan],
  );
  const isCode =
    code.type === 'any' || code.type === 'user' || code.type === 'field' || code.type === 'pet';
  const searchTerm = isCode ? code.code : code.type === 'text' ? code.text : '';
  const searchPets =
    canViewAnimals && (code.type === 'text' || code.type === 'any' || code.type === 'pet');
  const searchBreeders =
    canViewClients && (code.type === 'text' || code.type === 'any' || code.type === 'user');
  const searchFields =
    canViewClients && (code.type === 'text' || code.type === 'any' || code.type === 'field');

  const pets = useOrganizationAnimalSearch(organizationId, searchTerm, {
    enabled: active && searchPets && searchTerm.length > 0,
    debounce: false,
  });
  const breeders = useClinicClients(organizationId, {
    kind: 'BREEDER',
    search: searchTerm,
    enabled: active && searchBreeders && searchTerm.length > 0,
  });
  const fields = useClinicClients(organizationId, {
    kind: 'FIELD',
    search: searchTerm,
    enabled: active && searchFields && searchTerm.length > 0,
  });
  const lists = [
    searchPets ? pets : null,
    searchBreeders ? breeders : null,
    searchFields ? fields : null,
  ].filter((q): q is NonNullable<typeof q> => q !== null);
  const listsBusy = pending || lists.some((q) => q.isFetching && !q.isError);
  const listsError = lists.find((q) => q.isError)?.error ?? null;

  const petItems = pending || !searchPets ? [] : (pets.data?.items ?? []);
  const breederItems = pending || !searchBreeders ? [] : breeders.clients;
  const fieldItems = pending || !searchFields ? [] : fields.clients;
  const ownCount = petItems.length + breederItems.length + fieldItems.length;

  // An ID the clinic's own lists do not match → resolve it against every type.
  const resolve = useClinicCodeResolve(
    organizationId,
    isCode ? code : null,
    caps,
    active && isCode && !listsBusy && !listsError && ownCount === 0,
  );
  const resolved = ownCount === 0 ? (resolve.data ?? []) : [];
  const resolving = isCode && ownCount === 0 && canOpen && !listsBusy && resolve.isFetching;
  const total = ownCount + resolved.length;
  const kinds = new Set(resolved.map((h) => h.kind));
  const ambiguous = resolved.length > 1 && kinds.size > 1;

  const m = useClinicClientMutations(organizationId);

  const openPet = (animalId: string) =>
    router.push(Routes.organizationAnimalDetail(organizationId, animalId) as never);
  const openClient = (clientId: string) =>
    router.push(Routes.clinicClientDetail(organizationId, clientId) as never);

  const clear = () => {
    setTerm('');
    setFromScan(false);
  };

  // A scan that lands on exactly one openable result opens it directly.
  const single =
    ownCount === 1 && resolved.length === 0
      ? 'own'
      : ownCount === 0 && resolved.length === 1
        ? 'resolved'
        : null;
  useEffect(() => {
    if (!fromScan || listsBusy || resolving || !single) return;
    if (single === 'own') {
      const p = petItems[0];
      const c = breederItems[0] ?? fieldItems[0];
      clear();
      if (p) openPet(p.animalId);
      else if (c) openClient(c.id);
      return;
    }
    const h = resolved[0];
    if (!h) return;
    if (h.kind === 'pet') {
      clear();
      openPet(h.animalId);
    } else if (h.kind === 'breeder' || h.kind === 'field') {
      clear();
      openClient(h.client.id);
    }
    // 'account' / 'farm' (not added yet) stay on screen with their "add" action.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    fromScan,
    listsBusy,
    resolving,
    single,
    resolve.data,
    pets.data,
    breeders.clients,
    fields.clients,
  ]);

  const fail = (e: unknown) => toast.show({ tone: 'danger', message: clinicClientErrorMessage(e) });
  const addAccount = (userId: string) =>
    m.requestBreederLink.mutate(
      { userId },
      {
        onSuccess: (c) => {
          toast.show({ tone: 'success', message: t('search.added') });
          clear();
          openClient(c.id);
        },
        onError: fail,
      },
    );
  const addFarm = (farmCode: string) =>
    m.requestFieldLink.mutate(
      { farmCode },
      {
        onSuccess: (c) => {
          toast.show({ tone: 'success', message: t('search.added') });
          clear();
          openClient(c.id);
        },
        onError: fail,
      },
    );
  const adding = m.requestBreederLink.isPending || m.requestFieldLink.isPending;

  const settledNoMatch = !listsBusy && !resolving && !resolve.isError && total === 0;

  return (
    <View style={{ rowGap: theme.spacing.md }}>
      <Row gap="sm" align="center">
        <View style={{ flex: 1 }}>
          <SearchInput
            value={term}
            onChangeText={(v) => {
              setFromScan(false);
              setTerm(v);
            }}
            onClear={clear}
            placeholder={t('search.placeholder')}
            accessibilityLabel={t('search.placeholder')}
            fieldStyle={{
              borderRadius: 15,
              minHeight: 46,
              borderColor: '#e4ebe7',
              backgroundColor: '#fff',
            }}
          />
        </View>
        {canOpen ? (
          // `.dashsearch .primary` — the green 46px scan button.
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('search.scan')}
            onPress={() => setScanning(true)}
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
        ) : null}
      </Row>

      {!active ? (
        <Caption color="textMuted">{t('search.hint')}</Caption>
      ) : code.type === 'farmJoin' ? (
        <EmptyState icon="key-outline" title={t('search.farmJoinCode')} />
      ) : code.type === 'unknown' ? (
        <EmptyState icon="help-circle-outline" title={t('search.unknownCode')} />
      ) : (
        <View style={{ rowGap: theme.spacing.sm }}>
          <Row justify="space-between" align="center">
            <Text variant="bodyStrong">
              {!listsBusy && !resolving
                ? t('search.resultsCount', { count: total })
                : t('search.results')}
            </Text>
            <Text variant="label" color="primary" onPress={clear}>
              {t('search.clear')}
            </Text>
          </Row>

          {ambiguous ? <Caption color="textMuted">{t('search.ambiguous')}</Caption> : null}

          {listsError ? (
            <ErrorState
              error={listsError}
              onRetry={() => lists.forEach((q) => q.isError && void q.refetch())}
            />
          ) : listsBusy && ownCount === 0 ? (
            <Loading label={t('search.searching')} />
          ) : ownCount > 0 ? (
            <>
              <Group title={t('search.groups.pets')} show={petItems.length > 0}>
                {petItems.slice(0, SHOWN_PER_GROUP).map((p) => (
                  <AnimalCard key={p.animalId} pet={p} onPress={() => openPet(p.animalId)} />
                ))}
              </Group>
              <Group title={t('search.groups.breeders')} show={breederItems.length > 0}>
                {breederItems.slice(0, SHOWN_PER_GROUP).map((c) => (
                  <ClientHit
                    key={c.id}
                    client={c}
                    kind="breeder"
                    onPress={() => openClient(c.id)}
                  />
                ))}
              </Group>
              <Group title={t('search.groups.fields')} show={fieldItems.length > 0}>
                {fieldItems.slice(0, SHOWN_PER_GROUP).map((c) => (
                  <ClientHit key={c.id} client={c} kind="field" onPress={() => openClient(c.id)} />
                ))}
              </Group>
            </>
          ) : resolve.isError ? (
            <ErrorState error={resolve.error} onRetry={() => void resolve.refetch()} />
          ) : resolving ? (
            <Loading label={t('search.searching')} />
          ) : resolved.length > 0 ? (
            resolved.map((h) => (
              <ResolvedHit
                key={hitKey(h)}
                hit={h}
                canAdd={canManageClients}
                adding={adding}
                onOpenPet={openPet}
                onOpenClient={openClient}
                onAddAccount={addAccount}
                onAddFarm={addFarm}
              />
            ))
          ) : settledNoMatch && isCode && canOpen ? (
            <EmptyState icon="help-circle-outline" title={t('search.notFound')} />
          ) : settledNoMatch ? (
            <EmptyState
              icon="search-outline"
              title={t('search.noResults')}
              message={t('search.noResultsHint')}
            />
          ) : (
            <Loading label={t('search.searching')} />
          )}
        </View>
      )}

      <AnimalCodeScannerModal
        visible={scanning}
        title={t('search.scan')}
        onClose={() => setScanning(false)}
        onScanned={(scanned) => {
          setScanning(false);
          setFromScan(true);
          setTerm(scanned.trim());
        }}
      />
    </View>
  );
}

function hitKey(h: ClinicCodeHit): string {
  switch (h.kind) {
    case 'pet':
      return `pet:${h.animalId}`;
    case 'breeder':
    case 'field':
      return `client:${h.client.id}`;
    case 'account':
      return `account:${h.userId}`;
    case 'farm':
      return `farm:${h.farmCode}`;
  }
}

function Group({
  title,
  show,
  children,
}: {
  title: string;
  show: boolean;
  children: React.ReactNode;
}) {
  const theme = useTheme();
  if (!show) return null;
  return (
    <View style={{ rowGap: theme.spacing.xs }}>
      <Caption color="textMuted">{title}</Caption>
      {children}
    </View>
  );
}

/** `.record`-style row: avatar, name, a type chip and one detail line. */
function HitRow({
  icon,
  photoUrl,
  name,
  typeLabel,
  detail,
  onPress,
  action,
  testID,
}: {
  icon: 'person-outline' | 'leaf-outline';
  photoUrl?: string | null;
  name: string;
  typeLabel: string;
  detail?: string | null;
  onPress?: () => void;
  action?: React.ReactNode;
  testID?: string;
}) {
  const theme = useTheme();
  const body = (
    <Row gap="md" align="center">
      {photoUrl !== undefined ? (
        <Avatar uri={photoUrl} name={name} size="avatarMd" />
      ) : (
        <View
          style={{
            width: 44,
            height: 44,
            borderRadius: 22,
            backgroundColor: theme.colors.primarySoft,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon name={icon} size="iconSm" color="primary" />
        </View>
      )}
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
      {body}
    </Pressable>
  ) : (
    <View testID={testID} style={style}>
      {body}
    </View>
  );
}

function ClientHit({
  client,
  kind,
  onPress,
}: {
  client: ClinicClient;
  kind: 'breeder' | 'field';
  onPress: () => void;
}) {
  const { t } = useTranslation('clinicDashboard');
  const id = kind === 'field' ? client.farm?.publicCode : client.linkedUser?.publicCode;
  const detail = [id ? `ID ${id}` : null, client.archivedAt ? t('search.archived') : null]
    .filter(Boolean)
    .join(' · ');
  return (
    <HitRow
      testID={`search-${kind}-${client.id}`}
      icon={kind === 'field' ? 'leaf-outline' : 'person-outline'}
      photoUrl={client.photoUrl ?? null}
      name={client.displayName}
      typeLabel={kind === 'field' ? t('search.types.field') : t('search.types.breeder')}
      detail={detail || null}
      onPress={onPress}
    />
  );
}

function ResolvedHit({
  hit,
  canAdd,
  adding,
  onOpenPet,
  onOpenClient,
  onAddAccount,
  onAddFarm,
}: {
  hit: ClinicCodeHit;
  canAdd: boolean;
  adding: boolean;
  onOpenPet: (animalId: string) => void;
  onOpenClient: (clientId: string) => void;
  onAddAccount: (userId: string) => void;
  onAddFarm: (farmCode: string) => void;
}) {
  const { t } = useTranslation('clinicDashboard');
  switch (hit.kind) {
    case 'pet':
      return (
        <AnimalCard
          pet={{
            animalId: hit.animalId,
            publicCode: hit.publicCode,
            animal: {
              name: hit.name,
              species: hit.species,
              breed: hit.breed,
              photoUrl: hit.photoUrl,
            },
          }}
          onPress={() => onOpenPet(hit.animalId)}
        />
      );
    case 'breeder':
    case 'field':
      return (
        <ClientHit
          client={hit.client}
          kind={hit.kind}
          onPress={() => onOpenClient(hit.client.id)}
        />
      );
    case 'account':
    case 'farm': {
      const isAccount = hit.kind === 'account';
      return (
        <HitRow
          testID={isAccount ? `search-account-${hit.userId}` : `search-farm-${hit.farmCode}`}
          icon={isAccount ? 'person-outline' : 'leaf-outline'}
          name={hit.name}
          typeLabel={isAccount ? t('search.types.account') : t('search.types.farm')}
          detail={[
            isAccount ? (hit.publicCode ? `ID ${hit.publicCode}` : null) : `ID ${hit.farmCode}`,
            t('search.notAdded'),
          ]
            .filter(Boolean)
            .join(' · ')}
          action={
            canAdd ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={isAccount ? t('search.addBreeder') : t('search.addField')}
                disabled={adding}
                onPress={() => (isAccount ? onAddAccount(hit.userId) : onAddFarm(hit.farmCode))}
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 7,
                  borderRadius: 12,
                  backgroundColor: '#087d62',
                  opacity: adding ? 0.6 : 1,
                }}
              >
                <Text weight="bold" style={{ color: '#fff', fontSize: 13 }}>
                  {isAccount ? t('search.addBreeder') : t('search.addField')}
                </Text>
              </Pressable>
            ) : undefined
          }
        />
      );
    }
  }
}
