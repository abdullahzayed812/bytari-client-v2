import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, RefreshControl, ScrollView, View } from 'react-native';

import {
  AmountBanner,
  DesignButton,
  EmptyBox,
  FilterChip,
  RecordCard,
  SectionHero,
  SectionTitle,
  useTone,
} from '@/components/designKit';
import {
  ConfirmationDialog,
  EmptyState,
  ErrorState,
  Loading,
  useToast,
} from '@/components/feedback';
import { SearchInput } from '@/components/forms';
import { Row, SafeAreaScreen } from '@/components/layout';
import { AppHeader } from '@/components/navigation';
import { useDebouncedValue } from '@/hooks';
import { useTheme } from '@/theme';
import { formatDate } from '@/utils/format';

import { ExpenseFormSheet } from '../components/ExpenseFormSheet';
import { financeErrorMessage } from '../errors';
import { useExpenses, useFinanceMutations } from '../hooks';
import { useFinanceMoney } from '../money';
import { EXPENSE_CATEGORIES, type Expense, type ExpenseCategory } from '../types';
import { useFinanceCaps } from '../useFinanceCaps';

/**
 * Route `/org-finance/[organizationId]/expenses` — "المصاريف"
 * (`expensesPage`): "مصروف جديد", the total for the filter, a category
 * filter and "سجل المصاريف". Removal keeps the row for audit (soft delete).
 */
export default function ExpensesScreen() {
  const theme = useTheme();
  const { t } = useTranslation('finance');
  const { t: tc } = useTranslation('common');
  const money = useFinanceMoney();
  const toast = useToast();
  const tone = useTone('orange');
  const { organizationId } = useLocalSearchParams<{ organizationId: string }>();
  const orgId = organizationId ?? '';
  const caps = useFinanceCaps(orgId);
  const [raw, setRaw] = useState('');
  const [category, setCategory] = useState<ExpenseCategory | undefined>();
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<Expense | null>(null);
  const search = useDebouncedValue(raw, 300);
  const list = useExpenses(orgId, { search, category }, caps.canViewExpenses);
  const { deleteExpense } = useFinanceMutations(orgId);

  if (caps.ready && !caps.canViewExpenses) {
    return (
      <SafeAreaScreen>
        <AppHeader title={t('expenses.title')} showBack />
        <EmptyState icon="lock-closed-outline" title={t('noAccess')} />
      </SafeAreaScreen>
    );
  }
  return (
    <SafeAreaScreen>
      <AppHeader title={t('expenses.title')} showBack />
      <FlatList
        data={list.items}
        keyExtractor={(x) => x.id}
        contentContainerStyle={{
          padding: theme.screenPadding,
          rowGap: 10,
          paddingBottom: theme.spacing.huge,
        }}
        refreshControl={
          <RefreshControl
            refreshing={list.isRefetching}
            onRefresh={() => void list.refetch()}
            tintColor={tone.b}
            colors={[tone.b]}
          />
        }
        ListHeaderComponent={
          <View style={{ rowGap: 12, marginBottom: 3 }}>
            <SectionHero
              tone="orange"
              icon="wallet-outline"
              title={t('expenses.title')}
              subtitle={caps.isClinic ? t('expenses.subtitleClinic') : t('expenses.subtitleOffice')}
            />
            {caps.canManageExpenses ? (
              <Row>
                <DesignButton
                  tone="orange"
                  icon="add"
                  label={t('expenses.newExpense')}
                  onPress={() => setAdding(true)}
                  testID="expenses-new"
                />
              </Row>
            ) : null}
            <AmountBanner
              tone="orange"
              label={t('expenses.total')}
              amount={money(list.sum)}
              testID="expenses-total"
            />
            <SearchInput value={raw} onChangeText={setRaw} placeholder={t('expenses.search')} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <Row gap="sm">
                <FilterChip
                  tone="orange"
                  label={t('expenses.all')}
                  selected={!category}
                  onPress={() => setCategory(undefined)}
                />
                {EXPENSE_CATEGORIES.map((c) => (
                  <FilterChip
                    key={c}
                    tone="orange"
                    label={t(`categories.${c}`)}
                    selected={category === c}
                    onPress={() => setCategory(c)}
                    testID={`expenses-filter-${c}`}
                  />
                ))}
              </Row>
            </ScrollView>
            <SectionTitle>{t('expenses.section')}</SectionTitle>
          </View>
        }
        renderItem={({ item }) => (
          <RecordCard
            testID={`expense-${item.id}`}
            tone="orange"
            icon="wallet-outline"
            title={item.description}
            caption={[formatDate(item.expenseDate), item.note, item.createdByName]
              .filter(Boolean)
              .join(' · ')}
            amount={money(item.amount)}
            amountColor="danger"
            tag={{ label: t(`categories.${item.category}`), tone: 'orange' }}
            footer={
              caps.canManageExpenses ? (
                <Row>
                  <DesignButton
                    tone="red"
                    variant="outline"
                    icon="trash-outline"
                    label={t('expenses.delete')}
                    onPress={() => setRemoving(item)}
                    testID={`expense-delete-${item.id}`}
                  />
                </Row>
              ) : undefined
            }
          />
        )}
        ListEmptyComponent={
          list.isLoading || !caps.ready ? (
            <Loading />
          ) : list.error ? (
            <ErrorState error={list.error} onRetry={() => void list.refetch()} />
          ) : (
            <EmptyBox icon="wallet-outline" text={t('expenses.empty')} />
          )
        }
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          if (list.hasNextPage && !list.isFetchingNextPage) void list.fetchNextPage();
        }}
      />
      <ExpenseFormSheet visible={adding} onClose={() => setAdding(false)} organizationId={orgId} />
      <ConfirmationDialog
        visible={removing != null}
        title={t('expenses.deleteTitle')}
        message={t('expenses.deleteBody')}
        confirmLabel={t('expenses.delete')}
        cancelLabel={tc('actions.cancel')}
        destructive
        loading={deleteExpense.isPending}
        onCancel={() => setRemoving(null)}
        onConfirm={() =>
          removing &&
          deleteExpense.mutate(removing.id, {
            onSuccess: () => {
              setRemoving(null);
              toast.show({ tone: 'success', message: t('expenses.deleted') });
            },
            onError: (e) => {
              setRemoving(null);
              toast.show({ tone: 'danger', message: financeErrorMessage(e) });
            },
          })
        }
      />
    </SafeAreaScreen>
  );
}
