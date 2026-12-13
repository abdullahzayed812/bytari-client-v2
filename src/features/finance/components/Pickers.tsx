import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, View } from 'react-native';

import { DesignButton, EmptyBox, INK } from '@/components/designKit';
import { Loading } from '@/components/feedback';
import { SearchInput } from '@/components/forms';
import { BottomSheet } from '@/components/overlays';
import { Text } from '@/components/typography';
import { useInventoryItems } from '@/features/sales/hooks';
import type { InventoryItem } from '@/features/sales/types';
import { useDebouncedValue } from '@/hooks';
import { useTheme } from '@/theme';

import { useSuppliers } from '../hooks';
import type { Supplier } from '../types';

function PickRow({
  title,
  caption,
  onPress,
  testID,
}: {
  title: string;
  caption?: string | null;
  onPress: () => void;
  testID?: string;
}) {
  const theme = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        borderWidth: 1,
        borderColor: theme.colors.border,
        borderRadius: 12,
        padding: 10,
        backgroundColor: pressed ? theme.colors.surfaceMuted : theme.colors.surface,
      })}
    >
      <Text weight="bold" style={{ fontSize: 13 }}>
        {title}
      </Text>
      {caption ? <Text style={{ color: INK.muted, fontSize: 11 }}>{caption}</Text> : null}
    </Pressable>
  );
}

/** Active suppliers, searchable; "مورد جديد" when the caller may add one. */
export function SupplierPickerSheet({
  visible,
  onClose,
  organizationId,
  onPick,
  onAdd,
}: {
  visible: boolean;
  onClose: () => void;
  organizationId: string;
  onPick: (s: Supplier) => void;
  onAdd?: () => void;
}) {
  const { t } = useTranslation('finance');
  const [raw, setRaw] = useState('');
  const search = useDebouncedValue(raw, 300);
  const list = useSuppliers(organizationId, { search }, visible);
  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('purchaseForm.chooseSupplier')}>
      <View style={{ rowGap: 10, flexShrink: 1 }}>
        <SearchInput value={raw} onChangeText={setRaw} placeholder={t('suppliers.search')} />
        {onAdd ? (
          <DesignButton
            tone="teal"
            variant="soft"
            icon="add"
            label={t('suppliers.newSupplier')}
            onPress={onAdd}
            testID="picker-add-supplier"
          />
        ) : null}
        <FlatList
          data={list.items}
          keyExtractor={(s) => s.id}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ rowGap: 8 }}
          renderItem={({ item }) => (
            <PickRow
              testID={`pick-supplier-${item.id}`}
              title={item.name}
              caption={item.phone ?? t('suppliers.noPhone')}
              onPress={() => onPick(item)}
            />
          )}
          ListEmptyComponent={
            list.isLoading ? (
              <Loading />
            ) : (
              <EmptyBox icon="people-outline" text={t('suppliers.empty')} />
            )
          }
          onEndReached={() => {
            if (list.hasNextPage && !list.isFetchingNextPage) void list.fetchNextPage();
          }}
        />
      </View>
    </BottomSheet>
  );
}

/** Active stock items (search by name or barcode) for a purchase line. */
export function ItemPickerSheet({
  visible,
  onClose,
  organizationId,
  onPick,
}: {
  visible: boolean;
  onClose: () => void;
  organizationId: string;
  onPick: (item: InventoryItem) => void;
}) {
  const { t } = useTranslation('finance');
  const [raw, setRaw] = useState('');
  const search = useDebouncedValue(raw, 300);
  const list = useInventoryItems(organizationId, { search, status: 'active' }, visible);
  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('purchaseForm.chooseItem')}>
      <View style={{ rowGap: 10, flexShrink: 1 }}>
        <SearchInput value={raw} onChangeText={setRaw} placeholder={t('purchaseForm.searchItem')} />
        <FlatList
          data={list.items}
          keyExtractor={(i) => i.id}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ rowGap: 8 }}
          renderItem={({ item }) => (
            <PickRow
              testID={`pick-item-${item.id}`}
              title={item.name}
              caption={t('purchaseForm.inStock', { count: item.totalQuantity, unit: item.unit })}
              onPress={() => onPick(item)}
            />
          )}
          ListEmptyComponent={
            list.isLoading ? (
              <Loading />
            ) : (
              <EmptyBox icon="cube-outline" text={t('purchaseForm.noItems')} />
            )
          }
          onEndReached={() => {
            if (list.hasNextPage && !list.isFetchingNextPage) void list.fetchNextPage();
          }}
        />
      </View>
    </BottomSheet>
  );
}
