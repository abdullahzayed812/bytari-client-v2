import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { INK, useTone } from '@/components/designKit';
import { Input } from '@/components/forms';
import { Row } from '@/components/layout';
import { Text } from '@/components/typography';
import { useClinicClients } from '@/features/clinicClients/hooks';
import type { ClinicClient } from '@/features/clinicClients/types';
import { useOfficeCustomers } from '@/features/officeCustomers/hooks';
import { useDebouncedValue } from '@/hooks';

import { PAPER } from './Paper';

export interface PickedClient {
  id: string;
  name: string;
}

/**
 * "حضرة السيد" — the selected client (or "بيع نقدي بدون اسم" with the
 * "بدون اسم" reset) and a search by name / phone / ID over the clinic's
 * breeders + fields, or the office's customers. Archived clients are not
 * offered (a closed account takes no sale).
 */
export function ClientPicker({
  organizationId,
  isClinic,
  value,
  onChange,
}: {
  organizationId: string;
  isClinic: boolean;
  value: PickedClient | null;
  onChange: (c: PickedClient | null) => void;
}) {
  const { t } = useTranslation('sales');
  const tone = useTone('teal');
  const [raw, setRaw] = useState('');
  const search = useDebouncedValue(raw, 300).trim();
  const on = search.length > 0;
  const breeders = useClinicClients(organizationId, {
    kind: 'BREEDER',
    search,
    enabled: isClinic && on,
  });
  const fields = useClinicClients(organizationId, {
    kind: 'FIELD',
    search,
    enabled: isClinic && on,
  });
  const customers = useOfficeCustomers(organizationId, { search, enabled: !isClinic && on });
  const results: ClinicClient[] = on
    ? isClinic
      ? [...breeders.clients, ...fields.clients].slice(0, 8)
      : customers.customers.slice(0, 8)
    : [];
  const loading = isClinic ? breeders.isLoading || fields.isLoading : customers.isLoading;

  return (
    <View style={{ rowGap: 6 }}>
      <Row gap="sm" style={{ alignItems: 'center' }}>
        <Text
          testID="sale-customer-name"
          weight="bold"
          style={{ flex: 1, color: PAPER.ink, fontSize: 13 }}
          numberOfLines={2}
        >
          {value?.name ?? t('sale.cashCustomer')}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('sale.noName')}
          onPress={() => {
            onChange(null);
            setRaw('');
          }}
          style={{
            borderRadius: 999,
            borderWidth: 1,
            borderColor: tone.fieldBorder,
            paddingHorizontal: 10,
            paddingVertical: 4,
            backgroundColor: value ? '#fff' : tone.soft,
          }}
          testID="sale-no-name"
        >
          <Text style={{ color: tone.text, fontSize: 11 }}>{t('sale.noName')}</Text>
        </Pressable>
      </Row>
      <Input
        value={raw}
        onChangeText={setRaw}
        placeholder={t('sale.searchCustomer')}
        leftIcon="search-outline"
        autoCorrect={false}
        testID="sale-customer-search"
        fieldStyle={{ minHeight: 40, backgroundColor: '#fff', borderColor: PAPER.rule }}
      />
      {on ? (
        <View
          style={{ borderWidth: 1, borderColor: PAPER.rule, borderRadius: 10, overflow: 'hidden' }}
        >
          {results.map((c) => (
            <Pressable
              key={c.id}
              testID={`sale-client-${c.id}`}
              accessibilityRole="button"
              accessibilityLabel={c.displayName}
              onPress={() => {
                onChange({ id: c.id, name: c.displayName });
                setRaw('');
              }}
              style={{
                padding: 9,
                borderBottomWidth: 1,
                borderBottomColor: PAPER.rule,
                backgroundColor: '#fff',
              }}
            >
              <Text weight="bold" style={{ fontSize: 13 }}>
                {c.displayName}
              </Text>
              <Text style={{ color: INK.muted, fontSize: 11 }}>
                {[
                  c.phone,
                  c.linkedUser?.publicCode ? `ID: ${c.linkedUser.publicCode}` : null,
                  c.farm?.name,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            </Pressable>
          ))}
          {!loading && results.length === 0 ? (
            <Text style={{ color: INK.muted, fontSize: 12, padding: 9 }}>
              {t('sale.noCustomers')}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
