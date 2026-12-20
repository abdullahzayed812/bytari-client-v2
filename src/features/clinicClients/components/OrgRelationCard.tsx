import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/content';
import { Bubble, CounterBadge, type Tone } from '@/components/designKit';
import { Text } from '@/components/typography';
import { Routes } from '@/constants/routes';
import { useMyAccount } from '@/features/clientAccounts/hooks';
import { useMyReceipts } from '@/features/sales/hooks';

import { SECTION_META, quickTiles, sectionLabelKey, viewerTiles } from '../constants';
import { useViewerCounters } from '../hooks';
import { isRecordSection } from '../recordAccess';
import type { ClientRelation, ClinicClientSectionKey } from '../types';

import { ContactSheet } from './ContactSheet';

/** The section catalogue's surface tones → the gradient palette (same as SectionTile). */
const DESIGN_TONE: Record<string, Tone> = {
  dashboardMintSurface: 'green',
  dashboardBlueSurface: 'blue',
  dashboardVioletSurface: 'purple',
  dashboardAmberSurface: 'orange',
  dashboardRoseSurface: 'pink',
};

/** Design colours of the organization card (screenshots 2026-12-16). */
const C = {
  border: '#86c2a9',
  logoBg: '#e3f3ea',
  logoBorder: '#cfe6da',
  name: '#123c2e',
  muted: '#6b7a74',
  pillBg: '#dff2e7',
  pillText: '#17694a',
  toggle: '#0b7a5c',
  divider: '#e6ebe9',
  label: '#1d2a25',
  count: '#7b8783',
  moreText: '#0f5d4d',
  moreBorder: '#cfe6dc',
  moreA: '#e2f4eb',
  moreB: '#e6effb',
};

/** Where a section opens in the client's own view (mirrors MyClinicRelationScreen). */
export function openViewerSection(
  r: ClientRelation,
  key: ClinicClientSectionKey,
  openContact: () => void,
): void {
  switch (key) {
    case 'contact':
      openContact();
      return;
    case 'owner_info':
      router.push(Routes.myRelationInfo(r.relationId) as never);
      return;
    case 'owner_alerts':
      router.push(Routes.myRelationAlerts(r.relationId) as never);
      return;
    case 'finitems':
      router.push(Routes.myItems(r.relationId) as never);
      return;
    case 'owner_catalog':
      router.push(Routes.veterinaryOfficeProducts(r.clinic.id) as never);
      return;
    case 'owner_orders':
      router.push(Routes.orgStoreOrders);
      return;
    case 'debt':
      router.push(Routes.myAccount(r.relationId) as never);
      return;
    case 'owner_payments':
      router.push(Routes.myAccountPayments(r.relationId) as never);
      return;
    case 'finstatement':
      router.push(Routes.myAccountStatement(r.relationId) as never);
      return;
    case 'finreceipts':
      router.push(Routes.myReceipts(r.relationId) as never);
      return;
    default:
      if (isRecordSection(key)) router.push(Routes.myClinicRecords(r.relationId, key) as never);
  }
}

/**
 * The clinic / veterinary-office card on the client side — breeder ("عياداتي"),
 * field owner ("عيادات الحقل") and office customer ("مكاتبي البيطرية"): logo,
 * name, place + type chip, phone, a collapse toggle; up to four shortcut tiles
 * (the sections the organization shares, starred first) with their counts and
 * unread badges; and "إظهار المزيد" to the full relation. A previous (left /
 * archived) relation shows the header only. Visibility is the server's: only
 * shared sections arrive, and every count comes from viewer-scoped endpoints.
 */
export function OrgRelationCard({
  relation: r,
  previous,
  testID,
}: {
  relation: ClientRelation;
  previous?: boolean;
  testID?: string;
}) {
  const { t } = useTranslation('clinicClients');
  const { t: ta } = useTranslation('clientAccounts');
  const [expanded, setExpanded] = useState(true);
  const [contact, setContact] = useState(false);
  const office = r.kind === 'CUSTOMER' || r.clinic.type === 'VETERINARY_OFFICE';
  const current = !previous && r.linkStatus === 'LINKED';
  const tiles = current ? quickTiles(viewerTiles(r.sections)) : [];
  const has = (k: ClinicClientSectionKey) => tiles.some((s) => s.key === k);

  const needCounters = current && tiles.some((s) => isRecordSection(s.key));
  const counters = useViewerCounters(r.relationId, needCounters);
  const account = useMyAccount(r.relationId, current && has('debt'));
  const receipts = useMyReceipts(r.relationId, current && has('finreceipts'));

  const countFor = (key: ClinicClientSectionKey): { count?: number; badge?: number } => {
    if (key === 'debt') {
      return {
        count: account.data?.openCharges.length,
        badge: account.data?.unread || undefined,
      };
    }
    if (key === 'finreceipts') {
      return { count: receipts.data?.pages[0]?.meta.total };
    }
    if (isRecordSection(key)) {
      if (!counters.data) return {};
      const c = counters.data.find((x) => x.section === key);
      const n = c ? c.unread + c.due : 0;
      return { count: c?.total ?? 0, badge: n > 0 ? n : undefined };
    }
    return {};
  };

  const open = () => router.push(Routes.myClinicRelation(r.relationId) as never);
  const typeLabel = previous
    ? t('viewer.previousBadge')
    : office
      ? ta('offices.officeTag')
      : t('viewer.clinicTag');

  return (
    <View
      testID={testID ?? `org-card-${r.clinic.id}`}
      style={{
        backgroundColor: '#ffffff',
        borderWidth: 1.5,
        borderColor: previous ? '#d6dcda' : C.border,
        borderRadius: 24,
        padding: 16,
        rowGap: 14,
        opacity: previous ? 0.8 : 1,
        shadowColor: '#0b4f3c',
        shadowOpacity: 0.06,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 4 },
        elevation: 1,
      }}
    >
      {/* header: logo · name / place + type / phone · collapse */}
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', columnGap: 12 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={r.clinic.name}
          onPress={open}
          style={{
            width: 64,
            height: 64,
            borderRadius: 20,
            borderWidth: 2,
            borderColor: C.logoBorder,
            backgroundColor: C.logoBg,
            overflow: 'hidden',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {r.clinic.logoUrl ? (
            <Image
              source={{ uri: r.clinic.logoUrl }}
              style={{ width: '100%', height: '100%' }}
              contentFit="cover"
              accessibilityIgnoresInvertColors
            />
          ) : (
            <Ionicons name={office ? 'paw-outline' : 'medkit-outline'} size={32} color={C.toggle} />
          )}
        </Pressable>
        <View style={{ flex: 1, minWidth: 0, rowGap: 5 }}>
          <Text weight="bold" numberOfLines={1} style={{ fontSize: 17, color: C.name }}>
            {r.clinic.name}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
            {r.clinic.address ? (
              <Text numberOfLines={1} style={{ fontSize: 13, color: C.muted, flexShrink: 1 }}>
                {r.clinic.address}
              </Text>
            ) : null}
            <View
              style={{
                borderRadius: 10,
                paddingHorizontal: 9,
                paddingVertical: 3,
                backgroundColor: previous ? '#eef1f0' : C.pillBg,
              }}
            >
              <Text weight="bold" style={{ fontSize: 12, color: previous ? C.muted : C.pillText }}>
                {typeLabel}
              </Text>
            </View>
          </View>
          {r.clinic.phone ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', columnGap: 5 }}>
              <Ionicons name="call-outline" size={15} color={C.muted} />
              <Text weight="bold" style={{ fontSize: 13, color: '#4c5c56' }}>
                {`‎${r.clinic.phone}`}
              </Text>
            </View>
          ) : null}
          {r.farm ? (
            <Text numberOfLines={1} style={{ fontSize: 12, color: C.muted }}>
              {r.farm.name}
            </Text>
          ) : null}
        </View>
        {tiles.length > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={expanded ? t('collapse') : t('expand')}
            accessibilityState={{ expanded }}
            onPress={() => setExpanded((v) => !v)}
            hitSlop={6}
            testID={`${testID ?? `org-card-${r.clinic.id}`}-toggle`}
            style={({ pressed }) => ({
              width: 44,
              height: 44,
              borderRadius: 14,
              backgroundColor: C.toggle,
              alignItems: 'center',
              justifyContent: 'center',
              opacity: pressed ? 0.8 : 1,
            })}
          >
            <Ionicons name={expanded ? 'chevron-down' : 'chevron-up'} size={20} color="#fff" />
          </Pressable>
        ) : null}
      </View>

      {expanded && tiles.length > 0 ? (
        <>
          <View style={{ height: 1, backgroundColor: C.divider }} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 }}>
            {tiles.map((s) => {
              const meta = SECTION_META[s.key];
              const { count, badge } = countFor(s.key);
              const label = t(sectionLabelKey(s.key, office));
              return (
                <Pressable
                  key={s.key}
                  accessibilityRole="button"
                  accessibilityLabel={count !== undefined ? `${label}: ${count}` : label}
                  onPress={() => openViewerSection(r, s.key, () => setContact(true))}
                  testID={`org-tile-${s.key}`}
                  style={({ pressed }) => ({
                    width: '25%',
                    alignItems: 'center',
                    rowGap: 6,
                    opacity: pressed ? 0.8 : 1,
                  })}
                >
                  <View>
                    <Bubble
                      icon={meta.icon}
                      tone={DESIGN_TONE[meta.tone.surface] ?? 'green'}
                      size={58}
                    />
                    <CounterBadge count={badge} />
                  </View>
                  <Text
                    weight="bold"
                    numberOfLines={1}
                    style={{ fontSize: 13, color: C.label, textAlign: 'center' }}
                  >
                    {label}
                  </Text>
                  {count !== undefined ? (
                    <Text style={{ fontSize: 12, color: C.count, marginTop: -3 }}>{count}</Text>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        </>
      ) : null}

      {/* "إظهار المزيد" → the relation with every shared section */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('showMore')}
        onPress={open}
        testID={`${testID ?? `org-card-${r.clinic.id}`}-more`}
        style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}
      >
        <LinearGradient
          colors={[C.moreA, C.moreB]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={{
            height: 50,
            borderRadius: 16,
            borderWidth: 1,
            borderColor: C.moreBorder,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            columnGap: 10,
          }}
        >
          <Text weight="bold" style={{ fontSize: 15, color: C.moreText }}>
            {t('showMore')}
          </Text>
          <Icon name="chevron-forward" directional size="iconXs" color="primary" />
        </LinearGradient>
      </Pressable>

      <ContactSheet
        visible={contact}
        onClose={() => setContact(false)}
        organizationId={r.clinic.id}
        phone={r.clinic.phone}
        chatAvailable={current}
      />
    </View>
  );
}
