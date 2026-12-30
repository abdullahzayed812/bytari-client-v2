import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, TextInput, View } from 'react-native';

import { INK } from '@/components/designKit';
import { Row } from '@/components/layout';
import { Text } from '@/components/typography';
import { useClinicClients } from '@/features/clinicClients/hooks';
import type { ClinicClient } from '@/features/clinicClients/types';
import { parseUserCode } from '@/features/clinicClients/userQr';
import { useOfficeCustomers } from '@/features/officeCustomers/hooks';
import { useDebouncedValue } from '@/hooks';

import { BarcodeScannerModal } from './BarcodeScannerModal';
import { usePaper } from './Paper';

export interface PickedClient {
  id: string;
  name: string;
}

/** The design's customer-row colours (V36 `.posCustomer`). */
const C = {
  input: '#f7faf9',
  inputBorder: '#dbe5e6',
  scan: '#e4f3ed',
  green: '#087861',
};

/**
 * "حضرة السيد" — the selected client in the soft band (or "بيع نقدي بدون
 * مربي أو حقل" with the "بدون اسم" chip), a search by name / phone / ID over
 * the clinic's breeders + fields or the office's customers, and a QR scan of
 * the account ID. "بدون اسم" also lets the seller type a name to print on the
 * receipt — no account is created and the sale stays cash only. Archived
 * clients are not offered (a closed account takes no sale).
 */
export function ClientPicker({
  organizationId,
  isClinic,
  value,
  onChange,
  customerName,
  onCustomerNameChange,
  onSearchChange,
}: {
  organizationId: string;
  isClinic: boolean;
  value: PickedClient | null;
  onChange: (c: PickedClient | null) => void;
  /** The typed name of an unregistered customer (only while `value` is null). */
  customerName: string;
  onCustomerNameChange: (v: string) => void;
  /** The search text, so the form can refuse to save a half-typed search. */
  onSearchChange?: (v: string) => void;
}) {
  const { t } = useTranslation('sales');
  const { colors: P } = usePaper();
  const [raw, setRawState] = useState('');
  const [naming, setNaming] = useState(customerName.trim().length > 0);
  const [scanning, setScanning] = useState(false);
  const setRaw = (v: string) => {
    setRawState(v);
    onSearchChange?.(v);
  };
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
  const cashLabel = isClinic ? t('sale.unnamedCash') : t('sale.cashCustomer');
  const shown = value?.name ?? (customerName.trim() || cashLabel);

  return (
    <View style={{ rowGap: 6 }}>
      <Row
        gap="sm"
        style={{
          alignItems: 'center',
          backgroundColor: P.soft,
          borderRadius: 8,
          paddingVertical: 5,
          paddingHorizontal: 7,
        }}
      >
        <Text
          testID="sale-customer-name"
          weight="bold"
          style={{ flex: 1, color: P.ink, fontSize: 12 }}
          numberOfLines={2}
        >
          {shown}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('sale.noName')}
          accessibilityState={{ selected: !value }}
          onPress={() => {
            onChange(null);
            setRaw('');
            setNaming(true);
          }}
          hitSlop={6}
          style={{
            borderRadius: 5,
            paddingHorizontal: 7,
            paddingVertical: 3,
            backgroundColor: 'rgba(255,255,255,0.66)',
            borderWidth: value ? 0 : 1,
            borderColor: P.accent,
          }}
          testID="sale-no-name"
        >
          <Text weight="bold" style={{ color: P.accent, fontSize: 10 }}>
            {t('sale.noName')}
          </Text>
        </Pressable>
      </Row>

      {!value && naming ? (
        <View style={{ rowGap: 3 }}>
          <TextInput
            value={customerName}
            onChangeText={onCustomerNameChange}
            placeholder={t('sale.unnamedNamePlaceholder')}
            placeholderTextColor={INK.muted}
            maxLength={160}
            accessibilityLabel={t('sale.unnamedName')}
            testID="sale-customer-free-name"
            style={[styles.input, { color: P.ink }]}
          />
          <Text style={{ color: INK.muted, fontSize: 10 }}>{t('sale.unnamedHint')}</Text>
        </View>
      ) : null}

      <Row gap="sm" style={{ alignItems: 'center' }}>
        <View style={[styles.input, styles.searchBox]}>
          <Ionicons name="search-outline" size={15} color={INK.muted} />
          <TextInput
            value={raw}
            onChangeText={setRaw}
            placeholder={t('sale.searchCustomer')}
            placeholderTextColor={INK.muted}
            autoCorrect={false}
            accessibilityLabel={t('sale.searchCustomer')}
            testID="sale-customer-search"
            style={{ flex: 1, color: P.ink, fontSize: 12, paddingVertical: 0 }}
          />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('form.scan')}
          onPress={() => setScanning(true)}
          testID="sale-customer-scan"
          style={styles.scan}
        >
          <Ionicons name="qr-code-outline" size={17} color={C.green} />
        </Pressable>
      </Row>
      {on ? (
        <View
          style={{
            borderWidth: 1,
            borderColor: C.inputBorder,
            borderRadius: 10,
            overflow: 'hidden',
            backgroundColor: '#fff',
          }}
        >
          {results.map((c) => (
            <Pressable
              key={c.id}
              testID={`sale-client-${c.id}`}
              accessibilityRole="button"
              accessibilityLabel={c.displayName}
              onPress={() => {
                onChange({ id: c.id, name: c.displayName });
                onCustomerNameChange('');
                setNaming(false);
                setRaw('');
              }}
              style={{ padding: 9, borderBottomWidth: 1, borderBottomColor: C.inputBorder }}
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
      <BarcodeScannerModal
        visible={scanning}
        onClose={() => setScanning(false)}
        onScanned={(code) => {
          setScanning(false);
          // An account QR searches by its public ID; anything else as typed.
          setRaw(parseUserCode(code) ?? code.trim());
        }}
      />
    </View>
  );
}

const styles = {
  input: {
    minHeight: 36,
    backgroundColor: C.input,
    borderWidth: 1,
    borderColor: C.inputBorder,
    borderRadius: 8,
    paddingHorizontal: 9,
    fontSize: 12,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    columnGap: 6,
  },
  scan: {
    width: 34,
    height: 34,
    borderRadius: 9,
    backgroundColor: C.scan,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
};
