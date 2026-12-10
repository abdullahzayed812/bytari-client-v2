import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { Button, IconButton } from '@/components/actions';
import { Badge, Card, Icon } from '@/components/content';
import { Alert, ErrorState, Loading, useToast } from '@/components/feedback';
import { Radio, Switch } from '@/components/forms';
import { Row, SafeAreaScreen } from '@/components/layout';
import { AppHeader } from '@/components/navigation';
import { Caption, Text } from '@/components/typography';
import { useTheme } from '@/theme';

import { SectionTile } from '../components';
import {
  LOCKED_SECTIONS,
  MAX_QUICK_SECTIONS,
  OWNER_ONLY_SECTIONS,
  SECTION_META,
} from '../constants';
import { clinicClientErrorMessage } from '../errors';
import { useClinicClient, useClinicClientMutations, useDefaultSections } from '../hooks';
import type { ClinicClientKind, SectionSetting, SectionSettingsScope } from '../types';

/**
 * Route `/clinic-dashboard/[organizationId]/clients/settings?kind=&clientId=` —
 * V36 "تخصيص الأيقونات": show / hide, ≤4 starred shortcuts, order, and
 * per-section sharing with the account owner. Locked sections ("للعيادة
 * فقط") can never be shared — the server enforces it on save AND on read.
 */
export default function ClinicClientSettingsScreen() {
  const theme = useTheme();
  const { t } = useTranslation('clinicClients');
  const toast = useToast();
  const params = useLocalSearchParams<{
    organizationId: string;
    kind?: string;
    clientId?: string;
  }>();
  const orgId = params.organizationId ?? '';
  const kind: ClinicClientKind = params.kind === 'FIELD' ? 'FIELD' : 'BREEDER';
  const clientId = params.clientId || undefined;

  const client = useClinicClient(orgId, clientId);
  const defaults = useDefaultSections(orgId, kind);
  const source = clientId ? client.data?.sections : defaults.data;
  const m = useClinicClientMutations(orgId);

  const [sections, setSections] = useState<SectionSetting[] | null>(null);
  const [scope, setScope] = useState<SectionSettingsScope>(clientId ? 'one' : 'allfuture');
  useEffect(() => {
    if (source && !sections) setSections(source);
  }, [source, sections]);

  const locked = LOCKED_SECTIONS[kind];
  const clinicSections = useMemo(
    () => (sections ?? []).filter((s) => !OWNER_ONLY_SECTIONS.has(s.key)),
    [sections],
  );
  const ownerSections = useMemo(
    () => (sections ?? []).filter((s) => OWNER_ONLY_SECTIONS.has(s.key)),
    [sections],
  );
  const quick = clinicSections.filter((s) => s.active && s.quick);

  const patch = (key: SectionSetting['key'], change: Partial<SectionSetting>) =>
    setSections((prev) => (prev ?? []).map((s) => (s.key === key ? { ...s, ...change } : s)));

  const toggleQuick = (s: SectionSetting) => {
    if (!s.quick && quick.length >= MAX_QUICK_SECTIONS) {
      toast.show({ tone: 'warning', message: t('settings.notice') });
      return;
    }
    patch(s.key, { quick: !s.quick, ...(s.quick ? {} : { active: true }) });
  };

  const move = (key: SectionSetting['key'], dir: -1 | 1) =>
    setSections((prev) => {
      if (!prev) return prev;
      const i = prev.findIndex((s) => s.key === key);
      let j = i + dir;
      // Skip the viewer-only group so the clinic list reorders among itself.
      while (j >= 0 && j < prev.length && OWNER_ONLY_SECTIONS.has(prev[j]!.key)) j += dir;
      if (i < 0 || j < 0 || j >= prev.length) return prev;
      const next = [...prev];
      [next[i], next[j]] = [next[j]!, next[i]!];
      return next;
    });

  const save = () => {
    if (!sections) return;
    m.saveSections.mutate(
      { kind, clientId: scope === 'future' ? undefined : clientId, scope, sections },
      {
        onSuccess: (saved) => {
          if (scope === 'one') setSections(saved);
          toast.show({ tone: 'success', message: t('settings.saved') });
          router.back();
        },
        onError: (e) => toast.show({ tone: 'danger', message: clinicClientErrorMessage(e) }),
      },
    );
  };

  const loading = clientId ? client.isLoading : defaults.isLoading;
  const error = clientId ? client.error : defaults.error;
  const scopes: SectionSettingsScope[] = clientId
    ? ['one', 'all', 'future', 'allfuture']
    : ['all', 'future', 'allfuture'];

  return (
    <SafeAreaScreen>
      <AppHeader title={t('settings.title')} showBack />
      {!sections ? (
        loading ? (
          <Loading fill />
        ) : (
          <ErrorState
            error={error}
            onRetry={() => void (clientId ? client.refetch() : defaults.refetch())}
          />
        )
      ) : (
        <ScrollView
          contentContainerStyle={{
            padding: theme.screenPadding,
            rowGap: theme.spacing.lg,
            paddingBottom: theme.spacing.huge,
          }}
        >
          <Alert tone="info" message={t('settings.notice')} />

          {/* Compact card preview: 4 slots */}
          <Card variant="outlined" padding="md">
            <Text variant="bodyStrong" style={{ marginBottom: theme.spacing.sm }}>
              {t('settings.preview')}
            </Text>
            <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
              {Array.from({ length: MAX_QUICK_SECTIONS }, (_, i) => quick[i]).map((s, i) =>
                s ? (
                  <SectionTile key={s.key} sectionKey={s.key} onPress={() => toggleQuick(s)} />
                ) : (
                  <View
                    key={`empty-${i}`}
                    style={{
                      flexGrow: 1,
                      minWidth: '22%',
                      alignItems: 'center',
                      justifyContent: 'center',
                      paddingVertical: theme.spacing.lg,
                      borderRadius: theme.radius.xl,
                      borderWidth: 1,
                      borderStyle: 'dashed',
                      borderColor: theme.colors.border,
                    }}
                  >
                    <Caption>{t('settings.empty')}</Caption>
                  </View>
                ),
              )}
            </View>
          </Card>

          <Text variant="bodyStrong">{t('settings.manage')}</Text>
          <Caption>{t('lock.legend')}</Caption>
          {clinicSections.map((s, idx) => {
            const isLocked = locked.has(s.key);
            return (
              <Card
                key={s.key}
                variant="outlined"
                padding="md"
                style={!s.active ? { opacity: 0.7 } : undefined}
              >
                <Row gap="sm">
                  <Icon
                    name={SECTION_META[s.key].icon}
                    size="iconMd"
                    color={SECTION_META[s.key].tone.accent}
                  />
                  <View style={{ flex: 1, rowGap: 2 }}>
                    <Text variant="bodyMedium">{t(`sections.${s.key}`)}</Text>
                    <Row gap="xs" style={{ flexWrap: 'wrap' }}>
                      <Badge
                        size="sm"
                        tone={!s.active ? 'neutral' : s.quick ? 'primary' : 'info'}
                        label={
                          !s.active
                            ? t('settings.stateHidden')
                            : s.quick
                              ? t('settings.stateQuick')
                              : t('settings.stateFull')
                        }
                      />
                      {isLocked ? (
                        <Badge size="sm" tone="danger" label={t('lock.clinicOnly')} />
                      ) : (
                        <Badge
                          size="sm"
                          tone={s.shared ? 'success' : 'neutral'}
                          label={s.shared ? t('settings.stateShared') : t('lock.notShared')}
                        />
                      )}
                    </Row>
                  </View>
                  <IconButton
                    icon={s.quick ? 'star' : 'star-outline'}
                    color={s.quick ? 'warning' : 'textMuted'}
                    accessibilityLabel={`${t('settings.shortcut')}: ${t(`sections.${s.key}`)}`}
                    onPress={() => toggleQuick(s)}
                  />
                  <IconButton
                    icon="chevron-up"
                    size="sm"
                    disabled={idx === 0}
                    accessibilityLabel={`${t('settings.moveUp')}: ${t(`sections.${s.key}`)}`}
                    onPress={() => move(s.key, -1)}
                  />
                  <IconButton
                    icon="chevron-down"
                    size="sm"
                    disabled={idx === clinicSections.length - 1}
                    accessibilityLabel={`${t('settings.moveDown')}: ${t(`sections.${s.key}`)}`}
                    onPress={() => move(s.key, 1)}
                  />
                </Row>
                <View style={{ marginTop: theme.spacing.sm, rowGap: theme.spacing.xs }}>
                  <Switch
                    label={t('settings.visible')}
                    value={s.active}
                    onValueChange={(v) =>
                      patch(s.key, { active: v, ...(v ? {} : { quick: false }) })
                    }
                  />
                  {!isLocked ? (
                    <Switch
                      label={t('settings.shared')}
                      value={s.shared}
                      onValueChange={(v) => patch(s.key, { shared: v })}
                    />
                  ) : null}
                </View>
              </Card>
            );
          })}

          <Text variant="bodyStrong">{t('settings.ownerOnlyGroup')}</Text>
          {ownerSections.map((s) => (
            <Card key={s.key} variant="outlined" padding="md">
              <Row gap="sm">
                <Icon
                  name={SECTION_META[s.key].icon}
                  size="iconMd"
                  color={SECTION_META[s.key].tone.accent}
                />
                <Text variant="bodyMedium" style={{ flex: 1 }}>
                  {t(`sections.${s.key}`)}
                </Text>
              </Row>
              <View style={{ marginTop: theme.spacing.sm }}>
                <Switch
                  label={t('settings.shared')}
                  value={s.shared}
                  onValueChange={(v) => patch(s.key, { shared: v })}
                />
              </View>
            </Card>
          ))}

          <Text variant="bodyStrong">{t('settings.scope')}</Text>
          {scopes.map((sc) => (
            <Radio
              key={sc}
              label={t(`settings.scopes.${sc}`)}
              checked={scope === sc}
              onChange={() => setScope(sc)}
            />
          ))}

          {clientId && defaults.data ? (
            <Button
              variant="ghost"
              label={t('settings.resetDefaults')}
              onPress={() => setSections(defaults.data!)}
            />
          ) : null}
          <Button label={t('settings.save')} loading={m.saveSections.isPending} onPress={save} />
        </ScrollView>
      )}
    </SafeAreaScreen>
  );
}
