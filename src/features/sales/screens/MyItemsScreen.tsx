import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, RefreshControl, View } from 'react-native';

import { DesignButton, EmptyBox, Notice, RecordCard, SectionHero } from '@/components/designKit';
import { useFieldStyle } from '@/components/designKit/primitives';
import { ErrorState, Loading } from '@/components/feedback';
import { Row, SafeAreaScreen } from '@/components/layout';
import { AppHeader } from '@/components/navigation';
import { Routes } from '@/constants/routes';
import { useMyClinicRelation } from '@/features/clinicClients/hooks';
import { DateFieldInput, isValidIsoDate } from '@/features/farmShared';
import { useTheme } from '@/theme';
import { formatDate } from '@/utils/format';

import { useMyItems } from '../hooks';
import { useSalesMoney } from '../money';
import type { ViewerItem } from '../types';

/** One material the client bought, with every receipt line it appeared on. */
export interface MaterialGroup {
  key: string;
  name: string;
  unit: string | null;
  /** Net of returns. */
  quantity: number;
  amount: bigint;
  entries: ViewerItem[];
}

/**
 * Group material lines by name (case / spacing insensitive), keeping the
 * server's newest-first order for both the groups and their entries. Amounts
 * are whole dinars, summed as BigInt; returned units are taken off both the
 * quantity and the amount (at the line's unit price).
 */
export function groupMaterials(lines: ViewerItem[]): MaterialGroup[] {
  const groups = new Map<string, MaterialGroup>();
  for (const l of lines) {
    const key = l.name.trim().replace(/\s+/g, ' ').toLowerCase();
    let g = groups.get(key);
    if (!g) {
      g = { key, name: l.name.trim(), unit: l.unit, quantity: 0, amount: 0n, entries: [] };
      groups.set(key, g);
    }
    const net = Math.max(0, l.quantity - l.returnedQuantity);
    g.quantity += net;
    const price = /^\d+$/.test(l.unitPrice) ? BigInt(l.unitPrice) : 0n;
    g.amount += price * BigInt(net);
    g.entries.push(l);
  }
  return [...groups.values()];
}

/**
 * Route `/my-accounts/[relationId]/items` — V17 / V18 "المواد": every material
 * the breeder / field owner / customer bought from this clinic or office,
 * grouped by material, filterable by sale date. Only when the seller shares
 * the section (the server answers 404 otherwise); never the seller's cost.
 */
export default function MyItemsScreen() {
  const theme = useTheme();
  const { t } = useTranslation('sales');
  const money = useSalesMoney();
  const field = useFieldStyle('blue');
  const { relationId } = useLocalSearchParams<{ relationId: string }>();
  const rel = useMyClinicRelation(relationId);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const good = (v: string) => (v.trim() && isValidIsoDate(v.trim()) ? v.trim() : undefined);
  const range = { from: good(from), to: good(to) };
  const badRange = Boolean(range.from && range.to && toKey(range.from) > toKey(range.to));
  const list = useMyItems(relationId ?? '', badRange ? {} : range);
  const groups = useMemo(() => groupMaterials(list.items), [list.items]);
  const [open, setOpen] = useState<string | null>(null);
  const filtered = Boolean(range.from || range.to);
  const orgName = rel.data?.clinic.name ?? '';

  const header = (
    <View style={{ rowGap: theme.spacing.md, marginBottom: theme.spacing.sm }}>
      <SectionHero
        tone="blue"
        icon="cube-outline"
        title={t('viewerItems.title')}
        subtitle={orgName}
        description={t('viewerItems.hint', { org: orgName })}
      />
      <Row gap="sm" style={{ alignItems: 'flex-start' }}>
        <View style={{ flex: 1 }}>
          <DateFieldInput
            label={t('viewerItems.from')}
            value={from}
            onChangeText={setFrom}
            fieldStyle={field.fieldStyle}
            labelColor={field.labelColor}
            testID="my-items-from"
          />
        </View>
        <View style={{ flex: 1 }}>
          <DateFieldInput
            label={t('viewerItems.to')}
            value={to}
            onChangeText={setTo}
            fieldStyle={field.fieldStyle}
            labelColor={field.labelColor}
            testID="my-items-to"
          />
        </View>
      </Row>
      {badRange ? <Notice text={t('viewerItems.badRange')} /> : null}
      {from || to ? (
        <DesignButton
          tone="blue"
          variant="soft"
          icon="close-circle-outline"
          label={t('viewerItems.clear')}
          onPress={() => {
            setFrom('');
            setTo('');
          }}
          testID="my-items-clear"
          style={{ alignSelf: 'flex-start' }}
        />
      ) : null}
    </View>
  );

  return (
    <SafeAreaScreen>
      <AppHeader title={t('viewerItems.title')} showBack />
      <FlatList
        data={groups}
        keyExtractor={(g) => g.key}
        ListHeaderComponent={header}
        contentContainerStyle={{
          padding: theme.screenPadding,
          rowGap: 10,
          paddingBottom: theme.spacing.huge,
        }}
        refreshControl={
          <RefreshControl refreshing={list.isRefetching} onRefresh={() => void list.refetch()} />
        }
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          if (list.hasNextPage && !list.isFetchingNextPage) void list.fetchNextPage();
        }}
        renderItem={({ item: g }) => (
          <View style={{ rowGap: 6 }}>
            <RecordCard
              testID={`my-item-${g.key}`}
              tone="blue"
              icon="cube-outline"
              title={g.name}
              caption={[
                t('viewerItems.total', {
                  qty: g.unit ? `${g.quantity} ${g.unit}` : String(g.quantity),
                  amount: money(g.amount.toString()),
                }),
                t('viewerItems.times', { count: g.entries.length }),
              ].join(' · ')}
              onPress={() => setOpen(open === g.key ? null : g.key)}
            />
            {open === g.key ? (
              <View
                style={{ rowGap: 6, paddingStart: theme.spacing.lg }}
                testID={`my-item-entries-${g.key}`}
              >
                {g.entries.map((e) => (
                  <RecordCard
                    key={e.lineId}
                    tone="purple"
                    icon="receipt-outline"
                    title={t('viewerItems.entry', {
                      no: e.receiptNo,
                      date: formatDate(e.saleDate),
                    })}
                    caption={[
                      t('viewerItems.entryQty', { count: e.quantity, price: money(e.unitPrice) }),
                      e.returnedQuantity > 0
                        ? t('clientItems.returned', { count: e.returnedQuantity })
                        : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                    amount={money(e.lineTotal)}
                    struck={e.returnedQuantity >= e.quantity}
                    onPress={() => router.push(Routes.myReceipts(relationId ?? '') as never)}
                  />
                ))}
              </View>
            ) : null}
          </View>
        )}
        ListEmptyComponent={
          list.isLoading ? (
            <Loading />
          ) : list.error ? (
            <ErrorState error={list.error} onRetry={() => void list.refetch()} />
          ) : (
            <EmptyBox
              icon="cube-outline"
              text={filtered ? t('viewerItems.emptyFiltered') : t('viewerItems.empty')}
            />
          )
        }
        ListFooterComponent={
          list.isFetchingNextPage ? (
            <Loading />
          ) : list.hasNextPage ? (
            <DesignButton
              tone="blue"
              variant="outline"
              label={t('viewerItems.loadMore')}
              onPress={() => void list.fetchNextPage()}
              testID="my-items-more"
            />
          ) : null
        }
      />
    </SafeAreaScreen>
  );
}

/** YYYY-M-D → a sortable YYYY-MM-DD key. */
function toKey(d: string): string {
  const [y, m, day] = d.split('-');
  return `${y}-${(m ?? '').padStart(2, '0')}-${(day ?? '').padStart(2, '0')}`;
}
