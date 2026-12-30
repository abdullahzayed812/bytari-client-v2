import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, Pressable, View } from 'react-native';

import {
  DesignButton,
  INK,
  Notice,
  SectionHero,
  SectionTitle,
  useFieldStyle,
} from '@/components/designKit';
import { EmptyState, ErrorState, Loading, useToast } from '@/components/feedback';
import { Input } from '@/components/forms';
import { FormScrollView, Row, SafeAreaScreen } from '@/components/layout';
import { AppHeader } from '@/components/navigation';
import { Text } from '@/components/typography';
import {
  PaperBalance,
  PaperBalances,
  PaperFrame,
  PaperHeader,
  PaperMeta,
  PaperMetaBox,
  PaperSign,
  PaperTable,
  PaperTotal,
} from '@/features/sales/components/Paper';
import type { ReceiptCurrency } from '@/features/sales/types';
import { usePaperOrg } from '@/features/sales/usePaperOrg';
import { businessToday } from '@/lib/businessDate';
import type { PresignProvider } from '@/services/files/types';
import { pickImage, useMediaUpload } from '@/services/media';
import { useTheme } from '@/theme';
import { formatDate } from '@/utils/format';

import { orgToolsApi } from '../api';
import { orgToolsErrorMessage } from '../errors';
import { useReceiptTheme, useSaveReceiptSettings } from '../hooks';
import type { ReceiptTemplate, ReceiptTheme } from '../types';
import { useOrgToolsCaps } from '../useOrgToolsCaps';

type Colors = Pick<ReceiptTheme, 'lineColor' | 'secondaryColor' | 'softColor' | 'bgColor'>;

/** The server's presets (V47 `receiptTemplates` + this app's original look). */
export const RECEIPT_PRESETS: Record<Exclude<ReceiptTemplate, 'CUSTOM'>, Colors> = {
  DEFAULT: {
    lineColor: '#15727f',
    secondaryColor: '#7b867f',
    softColor: '#e1f6f7',
    bgColor: '#fffdf7',
  },
  CLASSIC: {
    lineColor: '#8b434c',
    secondaryColor: '#354d69',
    softColor: '#f6efe2',
    bgColor: '#fbfaf6',
  },
  MINT: {
    lineColor: '#2f6f61',
    secondaryColor: '#35586b',
    softColor: '#e8f5ef',
    bgColor: '#f8fcfa',
  },
  ROSE: {
    lineColor: '#9b5363',
    secondaryColor: '#45576c',
    softColor: '#f8ecef',
    bgColor: '#fffafb',
  },
  GOLD: {
    lineColor: '#8a6133',
    secondaryColor: '#4b596a',
    softColor: '#f8f0dc',
    bgColor: '#fffdf8',
  },
};
const PRESET_KEYS = Object.keys(RECEIPT_PRESETS) as (keyof typeof RECEIPT_PRESETS)[];
const COLOR_KEYS: (keyof Colors)[] = ['lineColor', 'secondaryColor', 'softColor', 'bgColor'];
const HEX = /^#[0-9a-fA-F]{6}$/;
const CURRENCIES: ReceiptCurrency[] = ['IQD', 'USD', 'NONE'];

/** The preset whose four colours are exactly these (else CUSTOM) — `receiptPreviewRender`. */
export function templateOf(c: Colors): ReceiptTemplate {
  const match = PRESET_KEYS.find((k) =>
    COLOR_KEYS.every(
      (key) => RECEIPT_PRESETS[k][key].toLowerCase() === c[key].trim().toLowerCase(),
    ),
  );
  return match ?? 'CUSTOM';
}

/**
 * Route `/org-tools/[organizationId]/receipt-settings` — "إعدادات الوصل"
 * (V47 `receiptSettings`): template buttons, the four receipt colours, an
 * optional receipt logo (else the organization logo) and a live paper
 * preview. The theme is used by the on-screen paper, the A5 print and the
 * customer's own receipts. `receipt.settings.manage` only.
 */
export default function ReceiptSettingsScreen() {
  const { t } = useTranslation('orgTools');
  const { organizationId } = useLocalSearchParams<{ organizationId: string }>();
  const orgId = organizationId ?? '';
  const caps = useOrgToolsCaps(orgId);
  const current = useReceiptTheme(orgId, caps.canManageReceiptSettings);

  if (caps.ready && !caps.canManageReceiptSettings) {
    return (
      <SafeAreaScreen>
        <AppHeader title={t('receipt.title')} showBack />
        <EmptyState
          icon="lock-closed-outline"
          title={t('noAccess')}
          message={t('receipt.readOnly')}
        />
      </SafeAreaScreen>
    );
  }
  return (
    <SafeAreaScreen>
      <AppHeader title={t('receipt.title')} showBack />
      {!caps.ready || current.isLoading ? (
        <Loading fill />
      ) : current.error || !current.data ? (
        <ErrorState error={current.error} onRetry={() => void current.refetch()} />
      ) : (
        <Editor orgId={orgId} saved={current.data} />
      )}
    </SafeAreaScreen>
  );
}

function Editor({ orgId, saved }: { orgId: string; saved: ReceiptTheme }) {
  const theme = useTheme();
  const { t } = useTranslation('orgTools');
  const { t: tSales } = useTranslation('sales');
  const toast = useToast();
  const field = useFieldStyle('purple');
  const save = useSaveReceiptSettings(orgId);
  const paperOrg = usePaperOrg(orgId);
  const [colors, setColors] = useState<Colors>({
    lineColor: saved.lineColor,
    secondaryColor: saved.secondaryColor,
    softColor: saved.softColor,
    bgColor: saved.bgColor,
  });
  const [currency, setCurrency] = useState<ReceiptCurrency>(saved.currency ?? 'IQD');
  /** `undefined` = unchanged; `null` = back to the org logo; a key = a new upload. */
  const [logoKey, setLogoKey] = useState<string | null | undefined>(undefined);
  const [logoPreview, setLogoPreview] = useState<string | null>(
    saved.hasCustomLogo ? saved.logoUrl : null,
  );

  const provider = useMemo<PresignProvider>(
    () => ({
      requestUpload: (file) =>
        orgToolsApi.logoUpload(orgId, {
          filename: file.name,
          mimeType: file.mimeType,
          size: file.size || 1,
        }),
    }),
    [orgId],
  );
  const upload = useMediaUpload(provider);
  useEffect(() => {
    if (upload.status === 'error')
      toast.show({ tone: 'danger', message: orgToolsErrorMessage(upload.error) });
  }, [upload.status, upload.error, toast]);

  const valid = COLOR_KEYS.every((k) => HEX.test(colors[k].trim()));
  const template = valid ? templateOf(colors) : 'CUSTOM';
  const previewTheme: ReceiptTheme = {
    template,
    ...(valid ? colors : RECEIPT_PRESETS.DEFAULT),
    logoUrl: logoPreview,
    hasCustomLogo: Boolean(logoPreview),
  };

  const pick = async () => {
    try {
      const file = await pickImage({ edit: { aspects: ['1:1', 'free'] } });
      if (!file) return;
      setLogoPreview(file.uri);
      const res = await upload.upload(file);
      if (res) setLogoKey(res.storageKey);
      else setLogoPreview(saved.hasCustomLogo ? saved.logoUrl : null);
    } catch (e) {
      toast.show({ tone: 'danger', message: orgToolsErrorMessage(e) });
    }
  };

  const submit = () => {
    if (!valid) return;
    save.mutate(
      {
        template,
        lineColor: colors.lineColor.trim(),
        secondaryColor: colors.secondaryColor.trim(),
        softColor: colors.softColor.trim(),
        bgColor: colors.bgColor.trim(),
        currency,
        ...(logoKey !== undefined ? { logoKey } : {}),
      },
      {
        onSuccess: () => {
          setLogoKey(undefined);
          toast.show({ tone: 'success', message: t('receipt.saved') });
        },
        onError: (e) => toast.show({ tone: 'danger', message: orgToolsErrorMessage(e) }),
      },
    );
  };

  return (
    <FormScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{
        padding: theme.screenPadding,
        rowGap: 12,
        paddingBottom: theme.spacing.huge,
      }}
    >
      <SectionHero
        tone="purple"
        icon="color-palette-outline"
        title={t('receipt.hero')}
        subtitle={t('receipt.heroSub')}
      />

      <SectionTitle>{t('receipt.templates')}</SectionTitle>
      <Row gap="sm" style={{ flexWrap: 'wrap', rowGap: 8 }}>
        {PRESET_KEYS.map((k) => {
          const p = RECEIPT_PRESETS[k];
          const chosen = template === k;
          return (
            <Pressable
              key={k}
              testID={`receipt-template-${k}`}
              accessibilityRole="button"
              accessibilityState={{ selected: chosen }}
              onPress={() => setColors({ ...p })}
              style={{
                width: '31%',
                borderWidth: chosen ? 2 : 1,
                borderColor: chosen ? p.lineColor : INK.line,
                backgroundColor: p.bgColor,
                borderRadius: 12,
                padding: 8,
                rowGap: 6,
                alignItems: 'center',
              }}
            >
              <Row gap="xs">
                {COLOR_KEYS.map((ck) => (
                  <View
                    key={ck}
                    style={{
                      width: 14,
                      height: 14,
                      borderRadius: 7,
                      backgroundColor: p[ck],
                      borderWidth: 1,
                      borderColor: '#0000001a',
                    }}
                  />
                ))}
              </Row>
              <Text weight="bold" style={{ color: p.lineColor, fontSize: 11 }}>
                {t(`receipt.template.${k}`)}
              </Text>
            </Pressable>
          );
        })}
      </Row>
      {template === 'CUSTOM' ? (
        <Text
          style={{ color: INK.muted, fontSize: 11 }}
        >{`${t('receipt.template.CUSTOM')} ✓`}</Text>
      ) : null}

      <SectionTitle>{t('receipt.colors')}</SectionTitle>
      {COLOR_KEYS.map((k) => {
        const v = colors[k];
        const ok = HEX.test(v.trim());
        return (
          <Input
            key={k}
            label={t(`receipt.${k}`)}
            value={v}
            onChangeText={(x) => setColors((c) => ({ ...c, [k]: x }))}
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={7}
            error={ok ? undefined : t('receipt.badColor')}
            testID={`receipt-color-${k}`}
            rightSlot={
              <View
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: 6,
                  backgroundColor: ok ? v.trim() : '#ffffff',
                  borderWidth: 1,
                  borderColor: '#0000002a',
                }}
              />
            }
            fieldStyle={field.fieldStyle}
            labelColor={field.labelColor}
          />
        );
      })}

      <SectionTitle>{t('receipt.currency')}</SectionTitle>
      <Row gap="sm" style={{ flexWrap: 'wrap', rowGap: 8 }}>
        {CURRENCIES.map((c) => {
          const chosen = currency === c;
          return (
            <Pressable
              key={c}
              testID={`receipt-currency-${c}`}
              accessibilityRole="radio"
              accessibilityState={{ selected: chosen }}
              onPress={() => setCurrency(c)}
              style={{
                flexGrow: 1,
                flexBasis: '30%',
                minHeight: 40,
                borderRadius: 10,
                borderWidth: 1,
                paddingHorizontal: 8,
                alignItems: 'center',
                justifyContent: 'center',
                borderColor: chosen ? '#a9d6be' : INK.line,
                backgroundColor: chosen ? '#e4f4eb' : '#fff',
              }}
            >
              <Text
                weight={chosen ? 'bold' : 'regular'}
                style={{ color: chosen ? '#087861' : INK.ink, fontSize: 12, textAlign: 'center' }}
              >
                {t(`receipt.currencies.${c}`)}
              </Text>
            </Pressable>
          );
        })}
      </Row>
      <Text style={{ color: INK.muted, fontSize: 11 }}>{t('receipt.currencyNote')}</Text>

      <SectionTitle>{t('receipt.logo')}</SectionTitle>
      <Row gap="md" style={{ alignItems: 'center' }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('receipt.uploadLogo')}
          onPress={() => void pick()}
          testID="receipt-logo"
          style={{
            width: 76,
            height: 76,
            borderRadius: 14,
            borderWidth: 1,
            borderStyle: 'dashed',
            borderColor: INK.emptyBorder,
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
          }}
        >
          {logoPreview ? (
            <Image source={{ uri: logoPreview }} style={{ width: 76, height: 76 }} />
          ) : (
            <Text style={{ color: INK.muted, fontSize: 11, textAlign: 'center' }}>
              {t('receipt.uploadLogo')}
            </Text>
          )}
        </Pressable>
        <View style={{ flex: 1, rowGap: 8 }}>
          <Text style={{ color: INK.muted, fontSize: 11 }}>{t('receipt.logoHint')}</Text>
          {logoPreview ? (
            <DesignButton
              tone="red"
              variant="soft"
              icon="refresh-outline"
              label={t('receipt.removeLogo')}
              onPress={() => {
                upload.reset();
                setLogoPreview(null);
                setLogoKey(null);
              }}
            />
          ) : null}
        </View>
      </Row>

      <SectionTitle>{t('receipt.preview')}</SectionTitle>
      <View testID="receipt-preview">
        <PaperFrame theme={previewTheme}>
          <PaperHeader org={paperOrg} />
          <PaperMetaBox>
            <PaperMeta label={tSales('sale.receiptNo')}>125</PaperMeta>
            <PaperMeta label={tSales('sale.date')}>{formatDate(businessToday())}</PaperMeta>
            <PaperMeta label={tSales('sale.customer')} wide>
              {t('receipt.sampleCustomer')}
            </PaperMeta>
          </PaperMetaBox>
          <PaperTable
            lines={[
              {
                key: 's1',
                name: t('receipt.sampleItem'),
                quantity: '10',
                price: '5000',
                total: '50000',
              },
            ]}
            minRows={2}
          />
          <PaperTotal amount="50000" currency={currency} />
          <PaperBalances>
            <PaperBalance label={tSales('receipt.paidAtSale')} value="30,000" />
            <PaperBalance label={tSales('receipt.remainingAtSale')} value="20,000" />
          </PaperBalances>
          <PaperSign />
        </PaperFrame>
      </View>
      <Notice icon="information-circle-outline" text={t('receipt.note')} />
      <DesignButton
        tone="purple"
        icon="checkmark"
        label={t('receipt.save')}
        onPress={submit}
        loading={save.isPending || upload.status === 'uploading'}
        disabled={!valid}
        testID="receipt-save"
        style={{ alignSelf: 'stretch' }}
      />
    </FormScrollView>
  );
}
