import { router, useLocalSearchParams } from 'expo-router';
import i18n from 'i18next';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, ScrollView, View } from 'react-native';

import { DesignButton, FilterChip, useFieldStyle } from '@/components/designKit';
import { EmptyState, ErrorState, Loading, useToast } from '@/components/feedback';
import { Input, Select } from '@/components/forms';
import { Row, SafeAreaScreen } from '@/components/layout';
import { AppHeader } from '@/components/navigation';
import { Text } from '@/components/typography';
import { Routes } from '@/constants/routes';
import {
  computeDilution,
  computeDose,
  DoseInputError,
  doseRuleUsable,
  doseUnitByWeight,
  isDoseItemType,
  type DoseInputs,
  type DoseMode,
  type DoseProfile,
  type DoseResult,
  type DoseRule,
} from '@/features/doseCalculator/dose';
import { useInventoryItem, useInventoryItems } from '@/features/sales/hooks';
import type { InventoryItem } from '@/features/sales/types';
import { useTheme } from '@/theme';
import { formatDate } from '@/utils/format';
import { newRequestId } from '@/utils/requestId';

import {
  DOSE,
  DoseEmpty,
  DoseFoot,
  DoseHero,
  DosePanel,
  DoseTabs,
  DoseTip,
  doseFmt,
  InfoBox,
  LinkBar,
  ResultCard,
} from '../components/DoseKit';
import { doseRuleProblem } from '../doseIssues';
import { orgToolsErrorMessage } from '../errors';
import { useDoseCalculations, useSaveCalculation } from '../hooks';
import type { DoseCalculation } from '../types';
import { useOrgToolsCaps } from '../useOrgToolsCaps';

type Tab = DoseMode | 'DILUTION' | 'HISTORY';

const profileOf = (item: InventoryItem): DoseProfile => ({
  itemType: item.itemType,
  activeIngredient: item.activeIngredient,
  concentration: item.dose?.concentration ?? null,
  concUnit: item.dose?.concUnit ?? null,
});

/** `doseEligible8`: an item with at least one reviewed, complete regimen. */
const eligible = (item: InventoryItem): boolean => (item.dose?.rules ?? []).some((r) => r.usable);

/**
 * A MEDICAL item the calculator cannot offer yet, with the first reason: no
 * regimen at all, or each regimen's problem (missing fields / not reviewed /
 * a mismatch) — so "no items" always says what to complete. The rule itself
 * is unchanged: only valid AND reviewed regimens are calculated.
 */
function needsDoseWork(item: InventoryItem): string | null {
  if (!isDoseItemType(item.itemType) || eligible(item)) return null;
  const rules = item.dose?.rules ?? [];
  const t = i18n.t as (key: string) => string;
  if (rules.length === 0) return t('orgTools:dose.noRules');
  const profile = profileOf(item);
  for (const r of rules) {
    const problem = doseRuleProblem(r, profile);
    if (problem) return problem;
  }
  return t('orgTools:issues.INCOMPLETE');
}

/**
 * Route `/org-tools/[organizationId]/dose` — Clinic Dashboard V36
 * "حاسبة الجرعات": individual / group dose from the clinic's own recorded,
 * reviewed regimens, solution dilution, and the saved history. Pure
 * arithmetic (the shared `dose.ts`, identical on the server, which
 * re-computes on save); never moves stock. Clinics only (V47: "لا حاسبة جرعات").
 */
export default function DoseCalculatorScreen() {
  const theme = useTheme();
  const { t } = useTranslation('orgTools');
  const { organizationId } = useLocalSearchParams<{ organizationId: string }>();
  const orgId = organizationId ?? '';
  const caps = useOrgToolsCaps(orgId);
  const [tab, setTab] = useState<Tab>('INDIVIDUAL');

  if (caps.ready && !caps.canUseDoseCalculator) {
    return (
      <SafeAreaScreen>
        <AppHeader title={t('dose.title')} showBack />
        <EmptyState icon="lock-closed-outline" title={t('noAccess')} />
      </SafeAreaScreen>
    );
  }

  const top = (
    <View style={{ rowGap: 13 }}>
      <DoseHero title={t('dose.heroTitle')} subtitle={t('dose.heroSub')} />
      <DoseTabs<Tab>
        value={tab}
        onChange={setTab}
        tabs={[
          {
            key: 'INDIVIDUAL',
            label: t('dose.tabs.INDIVIDUAL'),
            icon: 'person-outline',
            tone: 'green',
          },
          { key: 'GROUP', label: t('dose.tabs.GROUP'), icon: 'people-outline', tone: 'blue' },
          {
            key: 'DILUTION',
            label: t('dose.tabs.DILUTION'),
            icon: 'calculator-outline',
            tone: 'purple',
          },
          {
            key: 'HISTORY',
            label: t('dose.tabs.HISTORY'),
            icon: 'clipboard-outline',
            tone: 'orange',
          },
        ]}
      />
    </View>
  );

  return (
    <SafeAreaScreen>
      <AppHeader title={t('dose.title')} showBack />
      {!caps.ready ? (
        <Loading fill />
      ) : tab === 'HISTORY' ? (
        <HistoryTab orgId={orgId} header={top} />
      ) : (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            padding: theme.screenPadding,
            rowGap: 10,
            paddingBottom: theme.spacing.huge,
          }}
        >
          {top}
          {tab === 'DILUTION' ? (
            <DilutionTab />
          ) : (
            <CalculatorTab key={tab} orgId={orgId} mode={tab} canAddItem={caps.canEditDoses} />
          )}
          <DoseFoot text={t('dose.foot')} />
        </ScrollView>
      )}
    </SafeAreaScreen>
  );
}

// ---------------------------------------------------------------------------
// individual / group
// ---------------------------------------------------------------------------

function CalculatorTab({
  orgId,
  mode,
  canAddItem,
}: {
  orgId: string;
  mode: DoseMode;
  canAddItem: boolean;
}) {
  const { t } = useTranslation('orgTools');
  const toast = useToast();
  const field = useFieldStyle('green');
  const items = useInventoryItems(orgId, { status: 'active' });
  // The clinic's whole stock is needed to list every item with a dose.
  useEffect(() => {
    if (items.hasNextPage && !items.isFetchingNextPage) void items.fetchNextPage();
  }, [items.hasNextPage, items.isFetchingNextPage, items]);
  const list = useMemo(() => items.items.filter(eligible), [items.items]);
  const needsWork = useMemo(
    () =>
      items.items
        .map((i) => ({ item: i, reason: needsDoseWork(i) }))
        .filter((x): x is { item: InventoryItem; reason: string } => x.reason !== null),
    [items.items],
  );

  const [itemId, setItemId] = useState<string | null>(null);
  const [batchId, setBatchId] = useState<string | null>(null);
  const [species, setSpecies] = useState<string | null>(null);
  const [ruleIndex, setRuleIndex] = useState<string | null>(null);
  const [inputs, setInputs] = useState<Required<Record<keyof DoseInputs, string>>>({
    count: '',
    weight: '',
    water: '',
    feed: '',
  });
  const [requestId, setRequestId] = useState(newRequestId);
  const save = useSaveCalculation(orgId);

  const item = list.find((i) => i.id === itemId) ?? null;
  const detail = useInventoryItem(orgId, item?.id);
  const profile = item ? profileOf(item) : null;
  const rules: (DoseRule & { index: number })[] = useMemo(
    () =>
      item && profile
        ? (item.dose?.rules ?? [])
            .map((r, index) => ({ ...r, index }))
            .filter((r) => doseRuleUsable(r, profile, mode))
        : [],
    // eslint-disable-next-line react-hooks/exhaustive-deps -- profile derives from item
    [item, mode],
  );
  const speciesList = [...new Set(rules.map((r) => r.species))].filter(Boolean) as string[];
  const forSpecies = rules.filter((r) => r.species === species);
  const rule = forSpecies.find((r) => String(r.index) === ruleIndex) ?? null;

  const batches = useMemo(() => detail.data?.batches ?? [], [detail.data]);
  // Default: the first unexpired batch with stock (else the first unexpired, else any).
  useEffect(() => {
    if (!detail.data || batchId) return;
    const pick =
      batches.find((b) => !b.expired && b.quantity > 0) ??
      batches.find((b) => !b.expired) ??
      batches[0];
    if (pick) setBatchId(pick.id);
  }, [detail.data, batchId, batches]);
  const batch = batches.find((b) => b.id === batchId) ?? null;
  const expired = Boolean(batch?.expired);

  const reset = (level: 'item' | 'species' | 'rule') => {
    if (level === 'item') {
      setBatchId(null);
      setSpecies(null);
    }
    if (level !== 'rule') setRuleIndex(null);
    setRequestId(newRequestId());
  };

  let result: DoseResult | null = null;
  let issue: string | null = null;
  if (profile && rule) {
    try {
      result = computeDose(profile, rule, inputs, mode);
    } catch (e) {
      if (e instanceof DoseInputError) issue = t(`inputIssues.${e.issue}`);
      else throw e;
    }
  }
  const group = mode === 'GROUP';
  const out = (n: number | null) => (result ? `${doseFmt(n)} ${t(`output.${result.output}`)}` : '');

  const onSave = () => {
    if (!item || !rule || !result) return;
    save.mutate(
      {
        itemId: item.id,
        batchId: batch?.id ?? null,
        mode,
        ruleIndex: rule.index,
        inputs: {
          count: group ? inputs.count : null,
          weight: doseUnitByWeight(rule.unit) ? inputs.weight : null,
          water: rule.route === 'WATER' ? inputs.water : null,
          feed: rule.route === 'FEED' ? inputs.feed : null,
        },
        clientRequestId: requestId,
      },
      {
        onSuccess: () => {
          setRequestId(newRequestId());
          toast.show({ tone: 'success', message: t('dose.saved') });
        },
        onError: (e) => toast.show({ tone: 'danger', message: orgToolsErrorMessage(e) }),
      },
    );
  };

  const numberField = (key: keyof DoseInputs, label: string, placeholder: string) => (
    <Input
      key={key}
      label={label}
      value={inputs[key]}
      onChangeText={(v) => setInputs((s) => ({ ...s, [key]: v }))}
      keyboardType="decimal-pad"
      placeholder={placeholder}
      testID={`dose-input-${key}`}
      fieldStyle={field.fieldStyle}
      labelColor={field.labelColor}
    />
  );

  return (
    <>
      <DosePanel
        step={1}
        title={t('dose.step1')}
        right={
          canAddItem ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push(Routes.orgItemNew(orgId) as never)}
            >
              <Text weight="bold" style={{ color: DOSE.green, fontSize: 11 }}>
                {`+ ${t('dose.addItem')}`}
              </Text>
            </Pressable>
          ) : null
        }
      >
        {items.isLoading ? (
          <Loading />
        ) : items.error ? (
          <ErrorState error={items.error} onRetry={() => void items.refetch()} />
        ) : (
          <Select<string>
            label={t('dose.pickItem')}
            placeholder={t('dose.pickItemPlaceholder')}
            value={itemId}
            options={list.map((i) => ({
              value: i.id,
              label: i.name,
              description: t('dose.itemLine', {
                batch: i.nearestExpiry ? formatDate(i.nearestExpiry) : t('dose.noBatch'),
                qty: i.totalQuantity,
              }),
            }))}
            onChange={(v) => {
              setItemId(v);
              reset('item');
            }}
          />
        )}
        {!items.isLoading && list.length === 0 ? <DoseTip text={t('dose.noItems')} /> : null}
        {!items.isLoading && needsWork.length > 0 ? (
          <View style={{ rowGap: 6 }} testID="dose-needs-work">
            <Text weight="bold" style={{ color: DOSE.subhead, fontSize: 12 }}>
              {t('dose.needsWorkTitle', { count: needsWork.length })}
            </Text>
            <Text style={{ color: DOSE.tipInk, fontSize: 11 }}>{t('dose.needsWorkHint')}</Text>
            {needsWork.slice(0, 8).map(({ item: w, reason }) => (
              <Pressable
                key={w.id}
                accessibilityRole="button"
                accessibilityLabel={`${w.name} — ${t('dose.completeCta')}`}
                onPress={() =>
                  router.push(
                    (canAddItem
                      ? Routes.orgItemEdit(orgId, w.id)
                      : Routes.orgItem(orgId, w.id)) as never,
                  )
                }
                testID={`dose-needs-work-${w.id}`}
                style={({ pressed }) => ({
                  borderWidth: 1,
                  borderColor: '#f1dcb8',
                  backgroundColor: '#fffaf1',
                  borderRadius: 12,
                  padding: 10,
                  rowGap: 2,
                  opacity: pressed ? 0.8 : 1,
                })}
              >
                <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text weight="bold" style={{ fontSize: 12, flex: 1 }} numberOfLines={1}>
                    {w.name}
                  </Text>
                  <Text weight="bold" style={{ color: DOSE.green, fontSize: 11 }}>
                    {t('dose.completeCta')}
                  </Text>
                </Row>
                <Text style={{ color: DOSE.tipInk, fontSize: 11 }}>{reason}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
        <LinkBar
          icon="cube-outline"
          label={t('dose.openStock')}
          onPress={() => router.push(Routes.orgItems(orgId) as never)}
        />
        {item ? (
          <>
            <InfoBox
              rows={[
                [t('dose.active'), item.activeIngredient],
                [
                  t('dose.concentration'),
                  item.dose?.concentration
                    ? `${item.dose.concentration} ${t(`concUnits.${item.dose.concUnit ?? 'mg/ml'}`)}`
                    : t('dose.concNone'),
                ],
                [t('dose.batch'), batch ? (batch.batchNo ?? t('dose.noBatch')) : null],
                [t('dose.expiry'), batch?.expiryDate ? formatDate(batch.expiryDate) : null],
              ]}
            />
            {batches.length > 1 ? (
              <Select<string>
                label={t('dose.batch')}
                placeholder={t('dose.pickBatch')}
                value={batchId}
                options={batches.map((b) => ({
                  value: b.id,
                  label: b.batchNo ?? t('dose.noBatch'),
                  description: t('dose.itemLine', {
                    batch: b.expiryDate ? formatDate(b.expiryDate) : '—',
                    qty: b.quantity,
                  }),
                }))}
                onChange={(v) => {
                  setBatchId(v);
                  setRequestId(newRequestId());
                }}
              />
            ) : null}
            {expired ? <DoseTip text={t('dose.expiredTip')} testID="dose-expired" /> : null}
            <Select<string>
              label={t('dose.species')}
              placeholder={t('dose.pickSpecies')}
              value={species}
              options={speciesList.map((s) => ({ value: s, label: t(`species.${s}` as never) }))}
              onChange={(v) => {
                setSpecies(v);
                reset('species');
              }}
              searchable={false}
            />
            {speciesList.length === 0 ? <DoseTip text={t('dose.noSpecies')} /> : null}
            {species ? (
              <Select<string>
                label={t('dose.rule')}
                placeholder={t('dose.pickRule')}
                value={ruleIndex}
                options={forSpecies.map((r) => ({
                  value: String(r.index),
                  label: `${r.indication} · ${t(`routes.${r.route}` as never)} · ${r.dose} ${t(`units.${r.unit}` as never)}`,
                }))}
                onChange={(v) => {
                  setRuleIndex(v);
                  reset('rule');
                }}
                searchable={false}
              />
            ) : null}
          </>
        ) : null}
      </DosePanel>

      {rule ? (
        <>
          <DosePanel
            step={2}
            title={t('dose.step2')}
            right={
              <View
                style={{
                  backgroundColor: DOSE.reviewBg,
                  borderRadius: 999,
                  paddingHorizontal: 9,
                  paddingVertical: 3,
                }}
              >
                <Text weight="bold" style={{ color: DOSE.reviewInk, fontSize: 10 }}>
                  {t('dose.reviewed')}
                </Text>
              </View>
            }
          >
            <InfoBox
              rows={[
                [
                  t('dose.doseRow'),
                  `${rule.dose} ${t(`units.${rule.unit}` as never)} · ${t(`basisShort.${rule.basis}` as never)}`,
                ],
                [t('dose.route'), t(`routes.${rule.route}` as never)],
                [t('dose.indication'), rule.indication],
                [t('dose.frequency'), rule.frequency],
                [t('dose.days'), rule.days],
                [t('dose.source'), rule.source],
              ]}
            />
            <Details title={t('dose.warningsTitle')}>
              <InfoBox
                rows={[
                  [t('dose.warnings'), rule.warnings],
                  [t('dose.meat'), rule.withdrawMeat],
                  [t('dose.milk'), rule.withdrawMilk],
                  [t('dose.egg'), rule.withdrawEgg],
                ]}
              />
            </Details>
          </DosePanel>

          <DosePanel step={3} title={group ? t('dose.step3Group') : t('dose.step3Animal')}>
            {group ? numberField('count', t('dose.count'), t('dose.countPh')) : null}
            {doseUnitByWeight(rule.unit)
              ? numberField(
                  'weight',
                  group ? t('dose.avgWeight') : t('dose.weight'),
                  t('dose.weightPh'),
                )
              : null}
            {rule.route === 'WATER'
              ? numberField('water', t('dose.water'), t('dose.groupPh'))
              : null}
            {rule.route === 'FEED' ? numberField('feed', t('dose.feed'), t('dose.groupPh')) : null}
            {result ? (
              <View style={{ rowGap: 10 }}>
                <ResultCard
                  label={
                    result.group
                      ? result.basis === 'PER_DAY'
                        ? t('dose.result.groupPerDay')
                        : t('dose.result.groupPerDose')
                      : result.basis === 'PER_DAY'
                        ? t('dose.result.perDay')
                        : t('dose.result.perDose')
                  }
                  amount={doseFmt(result.amount)}
                  unit={t(`output.${result.output}`)}
                  caption={`${item?.name ?? ''} · ${t(`routes.${rule.route}` as never)}`}
                />
                <InfoBox
                  rows={[
                    [
                      result.group &&
                      result.individual !== null &&
                      !result.viaWater &&
                      !result.viaFeed
                        ? t('dose.result.perAnimal', { basis: t(`basisShort.${result.basis}`) })
                        : '',
                      result.group &&
                      result.individual !== null &&
                      !result.viaWater &&
                      !result.viaFeed
                        ? out(result.individual)
                        : null,
                    ],
                    [
                      t('dose.result.split'),
                      result.basis === 'PER_DAY' &&
                      result.perDose !== null &&
                      !result.viaWater &&
                      !result.viaFeed
                        ? out(result.perDose)
                        : null,
                    ],
                    [
                      t('dose.result.daily'),
                      result.basis === 'PER_DOSE' && result.daily !== null
                        ? out(result.daily)
                        : null,
                    ],
                    [
                      result.viaWater ? t('dose.result.mixWater') : t('dose.result.mixFeed'),
                      result.mix !== null
                        ? `${out(result.mix)} / ${result.mixUnit === 'L' ? 'L' : 'kg'}`
                        : null,
                    ],
                    [t('dose.result.course'), result.course !== null ? out(result.course) : null],
                  ]}
                />
                {result.group ? <DoseTip text={t('dose.result.groupTip')} /> : null}
                {(item?.totalQuantity ?? 0) <= 0 ? (
                  <DoseTip text={t('dose.result.noStock')} />
                ) : null}
                <DesignButton
                  tone="green"
                  icon="checkmark"
                  label={t('dose.save')}
                  onPress={onSave}
                  loading={save.isPending}
                  disabled={expired}
                  testID="dose-save"
                  style={{ alignSelf: 'stretch' }}
                />
              </View>
            ) : issue ? (
              <DoseTip text={issue} testID="dose-issue" />
            ) : null}
          </DosePanel>
        </>
      ) : null}
    </>
  );
}

/** `<details class="dose-details8">` — a collapsible block. */
function Details({ title, children }: { title: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <View
      style={{
        borderWidth: 1,
        borderColor: DOSE.detailsBorder,
        backgroundColor: DOSE.detailsBg,
        borderRadius: 11,
        padding: 10,
        rowGap: 8,
      }}
    >
      <Pressable accessibilityRole="button" onPress={() => setOpen((v) => !v)}>
        <Text weight="bold" style={{ color: DOSE.detailsInk, fontSize: 12 }}>
          {`${open ? '▾' : '▸'} ${title}`}
        </Text>
      </Pressable>
      {open ? children : null}
    </View>
  );
}

// ---------------------------------------------------------------------------
// dilution — C1·V1 = C2·V2
// ---------------------------------------------------------------------------

const DIL_UNITS = ['mg/ml', 'IU/ml', '% w/v', '% v/v'] as const;

function DilutionTab() {
  const { t } = useTranslation('orgTools');
  const field = useFieldStyle('purple');
  const [unit, setUnit] = useState<(typeof DIL_UNITS)[number]>('mg/ml');
  const [c1, setC1] = useState('');
  const [c2, setC2] = useState('');
  const [v2, setV2] = useState('');
  const r = computeDilution(c1, c2, v2);
  const touched = Boolean(c1 || c2 || v2);
  const ml = (n: number) => t('dose.dilution.ml', { value: doseFmt(n) });
  const fields: [string, string, (v: string) => void, string][] = [
    [t('dose.dilution.c1'), c1, setC1, 'c1'],
    [t('dose.dilution.c2'), c2, setC2, 'c2'],
    [t('dose.dilution.v2'), v2, setV2, 'v2'],
  ];
  return (
    <DosePanel step={1} title={t('dose.dilution.title')}>
      <DoseTip text={t('dose.dilution.tip')} />
      <View style={{ rowGap: 6 }}>
        <Text weight="bold" style={{ color: field.labelColor, fontSize: 12 }}>
          {t('dose.dilution.unit')}
        </Text>
        <Row gap="sm" style={{ flexWrap: 'wrap', rowGap: 8 }}>
          {DIL_UNITS.map((u) => (
            <FilterChip
              key={u}
              tone="purple"
              label={u}
              selected={unit === u}
              onPress={() => setUnit(u)}
            />
          ))}
        </Row>
      </View>
      {fields.map(([label, value, set, key]) => (
        <Input
          key={key}
          label={key === 'v2' ? label : `${label} (${unit})`}
          value={value}
          onChangeText={set}
          keyboardType="decimal-pad"
          testID={`dil-${key}`}
          fieldStyle={field.fieldStyle}
          labelColor={field.labelColor}
        />
      ))}
      {typeof r === 'object' ? (
        <InfoBox
          rows={[
            [t('dose.dilution.stock'), ml(r.stock)],
            [t('dose.dilution.diluent'), ml(r.diluent)],
            [t('dose.dilution.final'), ml(r.final)],
          ]}
        />
      ) : touched ? (
        <DoseTip
          testID="dil-issue"
          text={r === 'CANNOT_CONCENTRATE' ? t('dose.dilution.cannot') : t('dose.dilution.invalid')}
        />
      ) : null}
    </DosePanel>
  );
}

// ---------------------------------------------------------------------------
// history
// ---------------------------------------------------------------------------

function HistoryTab({ orgId, header }: { orgId: string; header: React.ReactNode }) {
  const theme = useTheme();
  const { t } = useTranslation('orgTools');
  const list = useDoseCalculations(orgId);
  return (
    <FlatList
      data={list.items}
      keyExtractor={(c) => c.id}
      contentContainerStyle={{
        padding: theme.screenPadding,
        rowGap: 10,
        paddingBottom: theme.spacing.huge,
      }}
      ListHeaderComponent={
        <View style={{ rowGap: 10, marginBottom: 2 }}>
          {header}
          <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <Text weight="bold" style={{ color: DOSE.head, fontSize: 13 }}>
              {t('dose.history.title')}
            </Text>
            <Text style={{ color: DOSE.foot, fontSize: 11 }}>
              {t('dose.history.count', { count: list.total })}
            </Text>
          </Row>
          {list.isLoading ? <Loading /> : null}
          {list.error ? (
            <ErrorState error={list.error} onRetry={() => void list.refetch()} />
          ) : null}
        </View>
      }
      ListEmptyComponent={
        !list.isLoading && !list.error ? <DoseEmpty text={t('dose.history.empty')} /> : null
      }
      renderItem={({ item }) => <HistoryCard c={item} />}
      onEndReachedThreshold={0.4}
      onEndReached={() => {
        if (list.hasNextPage && !list.isFetchingNextPage) void list.fetchNextPage();
      }}
    />
  );
}

/** `<details class="dose-history8">`. */
function HistoryCard({ c }: { c: DoseCalculation }) {
  const { t } = useTranslation('orgTools');
  const [open, setOpen] = useState(false);
  const unit = t(`output.${c.result.output}`);
  return (
    <View
      style={{
        backgroundColor: '#fff',
        borderWidth: 1,
        borderColor: DOSE.panelBorder,
        borderRadius: 14,
        padding: 12,
        rowGap: 8,
      }}
    >
      <Pressable
        accessibilityRole="button"
        onPress={() => setOpen((v) => !v)}
        testID={`dose-history-${c.id}`}
      >
        <Row gap="sm" style={{ alignItems: 'center' }}>
          <View style={{ flex: 1, rowGap: 2 }}>
            <Text weight="bold" style={{ fontSize: 13 }}>
              {c.itemName}
            </Text>
            <Text style={{ color: DOSE.foot, fontSize: 11 }}>
              {`${t(`species.${c.species}` as never)} · ${t(`dose.history.mode.${c.mode}`)} · ${formatDate(c.createdAt.slice(0, 10))}`}
            </Text>
          </View>
          <Text weight="bold" style={{ color: DOSE.green, fontSize: 15 }}>
            {`${doseFmt(c.result.amount)} ${unit}`}
          </Text>
        </Row>
      </Pressable>
      {open ? (
        <InfoBox
          rows={[
            [t('dose.indication'), c.rule.indication],
            [
              t('dose.history.recorded'),
              `${c.rule.dose} ${t(`units.${c.rule.unit}` as never)} · ${t(`basisShort.${c.rule.basis}` as never)}`,
            ],
            [t('dose.source'), c.rule.source],
            [t('dose.route'), t(`routes.${c.rule.route}` as never)],
            [
              t('dose.concentration'),
              c.concentration
                ? `${c.concentration} ${t(`concUnits.${c.concUnit ?? 'mg/ml'}`)}`
                : t('dose.concNone'),
            ],
            [t('dose.batch'), c.batchNo],
            [t('dose.history.weightIn'), c.inputs.weight],
            [t('dose.history.countIn'), c.inputs.count],
            [t('dose.history.waterIn'), c.inputs.water],
            [t('dose.history.feedIn'), c.inputs.feed],
            [t('dose.history.by'), c.createdByName],
          ]}
        />
      ) : null}
    </View>
  );
}
