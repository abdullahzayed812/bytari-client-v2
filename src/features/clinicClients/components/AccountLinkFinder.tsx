import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, TextInput, View } from 'react-native';

import { useToast } from '@/components/feedback';
import { Row } from '@/components/layout';
import { Text } from '@/components/typography';
import { DesignButton, EmptyBox, INK, Notice } from '@/features/clientAccounts/design';
import { FarmQrScannerModal } from '@/features/farmShared/components/FarmQrScannerModal';
import { useTheme } from '@/theme';

import { clinicClientErrorMessage } from '../errors';
import { lookupMissMessage } from '../lookupMiss';
import type { AccountLookupResult } from '../types';
import { parseUserQrPayload } from '../userQr';

/**
 * "ربط بالتطبيق" finder (V36 / V47 `accountLinkForm`): one field for the
 * user's ID (typed, or read from their QR with the camera), email or phone →
 * "بحث عن الحساب" → the `account-match` card (name + "ID: …") with the
 * confirm note and the link button. Exact matches only (server-side); the
 * link takes effect immediately (no acceptance step).
 */
export function AccountLinkFinder({
  visible,
  lookup,
  /** The file being linked (re-requesting on it is fine), if any. */
  clientId,
  sending,
  onSend,
  sendLabel,
  alreadyText,
  onOpenExisting,
  initialQuery,
  children,
}: {
  visible: boolean;
  lookup: (query: string) => Promise<AccountLookupResult>;
  clientId?: string;
  sending: boolean;
  onSend: (account: NonNullable<AccountLookupResult['account']>) => void;
  sendLabel?: string;
  /** "Already linked / pending on another file" wording of the caller. */
  alreadyText?: string;
  /** Offers "open the existing file" when the account already has one here. */
  onOpenExisting?: (clientId: string) => void;
  /** Looked up as soon as the finder opens (an ID from a search box / scan). */
  initialQuery?: string;
  /** Extra fields shown inside the match card above the send button (e.g. the customer type). */
  children?: React.ReactNode;
}) {
  const theme = useTheme();
  const { t } = useTranslation('clientAccounts');
  const toast = useToast();
  const [query, setQuery] = useState('');
  const [result, setResult] = useState<AccountLookupResult | null>(null);
  const [looking, setLooking] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [emptyHint, setEmptyHint] = useState(false);

  useEffect(() => {
    if (visible) {
      setQuery(initialQuery ?? '');
      setResult(null);
      setEmptyHint(false);
      if (initialQuery?.trim()) void search(initialQuery);
    }
    // `search` is recreated each render; only a (re)open should look up.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, initialQuery]);

  const search = async (raw: string) => {
    const q = raw.trim();
    setResult(null);
    setEmptyHint(!q);
    if (!q) return;
    setLooking(true);
    try {
      setResult(await lookup(q));
    } catch (e) {
      toast.show({ tone: 'danger', message: clinicClientErrorMessage(e) });
    } finally {
      setLooking(false);
    }
  };

  const existing = result?.existing;
  const blocked =
    existing != null &&
    existing.id !== clientId &&
    (existing.linkStatus === 'LINKED' || existing.linkStatus === 'PENDING');
  const fieldBg = theme.scheme === 'dark' ? theme.colors.surfaceMuted : '#f7faf9';

  return (
    <View style={{ rowGap: 10 }}>
      <Text weight="bold" style={{ fontSize: 12, color: '#08745a' }}>
        {t('link.label')}
      </Text>
      {/* `.accountscan` — the field + the camera button. */}
      <Row gap="sm">
        <View
          style={{
            flex: 1,
            minHeight: 46,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: theme.scheme === 'dark' ? theme.colors.border : '#d8e5df',
            backgroundColor: fieldBg,
            justifyContent: 'center',
            paddingHorizontal: 10,
          }}
        >
          <TextInput
            testID="link-query"
            accessibilityLabel={t('link.label')}
            value={query}
            onChangeText={(v) => {
              setQuery(v);
              setResult(null);
            }}
            placeholder={t('link.placeholder')}
            placeholderTextColor={INK.muted}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
            onSubmitEditing={() => void search(query)}
            // IDs, emails and phone numbers read left-to-right in every locale.
            style={{
              writingDirection: 'ltr',
              textAlign: 'left',
              color: theme.colors.textPrimary,
              fontSize: 14,
              paddingVertical: 8,
            }}
          />
        </View>
        <Pressable
          testID="link-scan"
          accessibilityRole="button"
          accessibilityLabel={t('link.scan')}
          onPress={() => setScanning(true)}
          style={({ pressed }) => ({
            width: 45,
            height: 46,
            borderRadius: 12,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: theme.scheme === 'dark' ? theme.colors.surfaceMuted : '#e0f3eb',
            opacity: pressed ? 0.7 : 1,
          })}
        >
          <Ionicons name="scan-outline" size={22} color="#08664e" />
        </Pressable>
      </Row>
      <Row>
        <DesignButton
          tone="green"
          variant="outline"
          icon="search-outline"
          label={t('link.search')}
          loading={looking}
          onPress={() => void search(query)}
          testID="link-search"
        />
      </Row>

      {emptyHint ? <EmptyBox text={t('link.emptyQuery')} icon="search-outline" /> : null}
      {result && !result.account ? (
        // The server's reason: a field / animal ID, the org's own member, … .
        <EmptyBox text={lookupMissMessage(result.miss, 'account')} icon="person-outline" />
      ) : null}
      {result?.account ? (
        blocked ? (
          <>
            <EmptyBox text={alreadyText ?? t('link.alreadyLinked')} icon="link-outline" />
            {onOpenExisting && existing ? (
              <Row>
                <DesignButton
                  tone="green"
                  variant="outline"
                  icon="person-circle-outline"
                  label={t('link.openExisting')}
                  onPress={() => onOpenExisting(existing.id)}
                  testID="link-open-existing"
                />
              </Row>
            ) : null}
          </>
        ) : (
          <AccountMatchCard
            name={result.account.name}
            publicCode={result.account.publicCode ?? null}
          >
            <Text style={{ fontSize: 12, color: INK.muted, textAlign: 'center' }}>
              {t('link.verify')}
            </Text>
            {children}
            <Row>
              <DesignButton
                tone="green"
                icon="link-outline"
                label={sendLabel ?? t('link.send')}
                loading={sending}
                disabled={sending}
                onPress={() => onSend(result.account!)}
                testID="link-send"
              />
            </Row>
          </AccountMatchCard>
        )
      ) : null}
      <Notice icon="shield-checkmark-outline" text={t('link.consent')} />

      <FarmQrScannerModal
        visible={scanning}
        title={t('link.scan')}
        parse={parseUserQrPayload}
        onClose={() => setScanning(false)}
        onInvalid={() => toast.show({ tone: 'warning', message: t('link.badQr') })}
        onScanned={(code) => {
          setScanning(false);
          setQuery(code);
          void search(code);
        }}
      />
    </View>
  );
}

/** `.profileid` — the "ID: 7KQ2M9X" pill (always LTR). */
export function ProfileIdBadge({ code, large }: { code: string; large?: boolean }) {
  return (
    <View
      testID="profile-id"
      style={{
        alignSelf: 'center',
        borderRadius: 24,
        borderWidth: large ? 2 : 1,
        borderColor: large ? '#abd5c1' : '#b7e1d1',
        backgroundColor: large ? '#cfeadd' : '#d4eee4',
        paddingHorizontal: large ? 22 : 10,
        minHeight: large ? 44 : 28,
        justifyContent: 'center',
      }}
    >
      <Text
        selectable
        weight="bold"
        style={{
          color: '#0f5d4d',
          fontSize: large ? 17 : 12,
          letterSpacing: 0.4,
          writingDirection: 'ltr',
        }}
      >
        {`ID: ${code}`}
      </Text>
    </View>
  );
}

/** `.account-match` — the found account, centred on a mint card. */
export function AccountMatchCard({
  name,
  publicCode,
  children,
}: {
  name: string;
  publicCode: string | null;
  children?: React.ReactNode;
}) {
  const theme = useTheme();
  const dark = theme.scheme === 'dark';
  return (
    <LinearGradient
      testID="account-match"
      colors={dark ? [theme.colors.surfaceMuted, theme.colors.surface] : ['#e7f5ee', '#ffffff']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{
        borderWidth: 1,
        borderColor: dark ? theme.colors.border : '#b8ded0',
        borderRadius: 18,
        paddingVertical: 16,
        paddingHorizontal: 12,
        alignItems: 'center',
        rowGap: 8,
      }}
    >
      <View
        style={{
          width: 64,
          height: 64,
          borderRadius: 20,
          backgroundColor: dark ? theme.colors.surface : '#d9dddc',
          borderWidth: 3,
          borderColor: '#d8eee5',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Ionicons name="person" size={34} color="#ffffff" />
      </View>
      <Text weight="bold" style={{ fontSize: 17, color: theme.colors.textPrimary }}>
        {name}
      </Text>
      {publicCode ? <ProfileIdBadge code={publicCode} /> : null}
      <View style={{ alignSelf: 'stretch', rowGap: 10 }}>{children}</View>
    </LinearGradient>
  );
}
