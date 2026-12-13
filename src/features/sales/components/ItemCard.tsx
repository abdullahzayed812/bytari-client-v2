import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Image, Pressable, StyleSheet, View } from 'react-native';

import { Tag, INK, useTone } from '@/components/designKit';
import { Row } from '@/components/layout';
import { Text } from '@/components/typography';
import { useTheme } from '@/theme';
import { formatDate } from '@/utils/format';

import { useSalesMoney } from '../money';
import type { InventoryItem } from '../types';

/**
 * V36 `.stockrow` — the item photo, name, "company · N متوفر", the nearest
 * batch expiry, the sale price with its stock / expiry flag, and (management
 * only) the private purchase price. Tapping opens the item.
 */
export function ItemCard({
  item,
  onPress,
  actions,
}: {
  item: InventoryItem;
  onPress: () => void;
  actions?: {
    label: string;
    icon: keyof typeof Ionicons.glyphMap;
    onPress: () => void;
    testID?: string;
  }[];
}) {
  const theme = useTheme();
  const { t } = useTranslation('sales');
  const money = useSalesMoney();
  const blue = useTone('blue');
  const flag = item.outOfStock
    ? { label: t('items.outOfStock'), tone: 'red' as const }
    : item.expiredQuantity > 0
      ? { label: t('items.expired'), tone: 'red' as const }
      : item.lowStock
        ? { label: t('items.lowStock'), tone: 'orange' as const }
        : item.expiringSoon
          ? { label: t('items.expiringSoon'), tone: 'orange' as const }
          : null;
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
      ]}
    >
      <Pressable
        testID={`item-${item.id}`}
        accessibilityRole="button"
        accessibilityLabel={item.name}
        onPress={onPress}
      >
        <Row gap="md" style={{ alignItems: 'center' }}>
          <View style={[styles.thumb, { backgroundColor: blue.soft }]}>
            {item.imageUrl ? (
              <Image source={{ uri: item.imageUrl }} style={styles.img} resizeMode="cover" />
            ) : (
              <Ionicons name="cube-outline" size={22} color={blue.b} />
            )}
          </View>
          <View style={{ flex: 1, rowGap: 2 }}>
            <Text weight="bold" style={{ fontSize: 14 }} numberOfLines={2}>
              {item.name}
            </Text>
            <Text style={{ color: INK.muted, fontSize: 11 }} numberOfLines={1}>
              {[
                item.company || t(`itemTypes.${item.itemType}`),
                t('items.available', { count: item.totalQuantity }),
              ].join(' · ')}
            </Text>
            {item.nearestExpiry ? (
              <Text style={{ color: INK.muted, fontSize: 11 }} numberOfLines={1}>
                {t('items.batchLine', {
                  batch: item.batchCount,
                  expiry: formatDate(item.nearestExpiry),
                })}
              </Text>
            ) : null}
          </View>
          <View style={{ alignItems: 'flex-end', rowGap: 3 }}>
            <Text weight="bold" style={{ color: blue.b, fontSize: 13 }}>
              {money(item.salePrice)}
            </Text>
            {flag ? (
              <Tag label={flag.label} tone={flag.tone} />
            ) : (
              <Text style={{ color: INK.muted, fontSize: 10 }}>{t('items.salePrice')}</Text>
            )}
            {item.purchasePrice != null ? (
              <Text style={{ color: INK.muted, fontSize: 10 }}>
                {t('items.cost', { amount: money(item.purchasePrice) })}
              </Text>
            ) : null}
          </View>
        </Row>
      </Pressable>
      {actions && actions.length > 0 ? (
        <Row gap="sm" style={{ marginTop: 10 }}>
          {actions.map((a) => (
            <Pressable
              key={a.label}
              testID={a.testID}
              accessibilityRole="button"
              accessibilityLabel={a.label}
              onPress={a.onPress}
              style={[styles.action, { backgroundColor: blue.soft }]}
            >
              <Ionicons name={a.icon} size={14} color={blue.b} />
              <Text weight="bold" style={{ color: blue.b, fontSize: 11 }}>
                {a.label}
              </Text>
            </Pressable>
          ))}
        </Row>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 16, padding: 12 },
  thumb: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  img: { width: 48, height: 48 },
  action: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    columnGap: 4,
    borderRadius: 10,
    paddingVertical: 7,
  },
});
