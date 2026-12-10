import { Image } from 'expo-image';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { Pressable, View, type DimensionValue } from 'react-native';

import { Icon } from '@/components/content';
import { Caption, Text } from '@/components/typography';
import { useTheme } from '@/theme';

import {
  PUBLICATION_KIND_META,
  PUBLICATION_STATUS_TONE,
  publicationSpeciesIcon,
} from '../constants';
import type { PublicationKind, PublicationStatus, PublicPublication } from '../types';

export interface AnimalCardProps {
  publication: PublicPublication;
  kind: PublicationKind;
  width: DimensionValue;
  onPress: () => void;
  /** "My Listings" view — show the moderation status pill. */
  status?: PublicationStatus;
}

/** The meta lines' text (age / sex / location): one step under `caption`. */
const META_TEXT = { fontSize: 12, lineHeight: 16 } as const;

/** Age label from the joined animal — falls back to the age-estimate bucket. */
function ageLabel(
  animal: PublicPublication['animal'],
  t: TFunction<'publications'>,
): string | null {
  if (animal.ageEstimate) return t(`ageEstimate.${animal.ageEstimate}`);
  if (!animal.dateOfBirth) return null;
  const months =
    (Date.now() - new Date(animal.dateOfBirth).getTime()) / (1000 * 60 * 60 * 24 * 30.4);
  if (months < 12) return t('card.ageMonths', { count: Math.max(1, Math.round(months)) });
  return t('card.ageYears', { count: Math.round(months / 12) });
}

/**
 * The list-screen card — image, name/breed, then age / gender on one line
 * and the location on its own line below. The corner badge is the kind ("مفقود" /
 * "متاح للتبني" / "متاح للتزاوج"). A RESOLVED listing (FOUND / ADOPTED /
 * MATED / CLOSED) stays in the list with the same design (photo NOT dimmed)
 * and a clear status strip («تم التبني» / «تم التزاوج» / «تم العثور عليه»)
 * across the top, but is NON-INTERACTIVE: pressing it opens nothing. There
 * is no delete control on the card — the owner finishes a listing with the
 * kind's completion action inside the listing.
 */
export function AnimalCard({ publication, kind, width, onPress, status }: AnimalCardProps) {
  const theme = useTheme();
  const { t } = useTranslation('publications');
  const { animal } = publication;
  const meta = PUBLICATION_KIND_META[kind];
  const accent = theme.colors[meta.accent];
  const cover = animal.galleryUrls[0] ?? null;
  // LOST: the district, falling back to the governorate (both required on
  // create, but older rows may only carry one); ADOPTION / MATING: the city.
  const location =
    (kind === 'LOST'
      ? publication.lostDistrict?.trim() || publication.lostGovernorate?.trim()
      : publication.city?.trim()) || null;
  const age = ageLabel(animal, t);
  const resolution = publication.resolution ?? null;
  const statusColor = status
    ? theme.colors[
        PUBLICATION_STATUS_TONE[status] === 'success'
          ? 'success'
          : PUBLICATION_STATUS_TONE[status] === 'danger'
            ? 'danger'
            : 'warning'
      ]
    : undefined;

  return (
    <Pressable
      accessibilityRole={resolution ? undefined : 'button'}
      accessibilityLabel={
        resolution
          ? `${animal.name} — ${t(`resolution.status.${resolution}`)}`
          : t('card.open', { name: animal.name })
      }
      accessibilityState={{ disabled: Boolean(resolution) }}
      disabled={Boolean(resolution)}
      onPress={resolution ? undefined : onPress}
      style={({ pressed }) => [
        {
          width,
          borderRadius: theme.radius.xl,
          backgroundColor: theme.colors.surface,
          borderWidth: 1,
          borderColor: theme.colors.border,
          overflow: 'hidden',
          ...theme.shadows.xs,
        },
        pressed && !resolution && { opacity: 0.85 },
      ]}
    >
      <View style={{ aspectRatio: 1, backgroundColor: theme.colors.surfaceAccent }}>
        {cover ? (
          <Image
            source={cover}
            style={{ width: '100%', height: '100%' }}
            contentFit="cover"
            accessibilityIgnoresInvertColors
          />
        ) : (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name={publicationSpeciesIcon(animal.species)} size="iconXl" color="primary" />
          </View>
        )}
        {resolution ? null : (
          <View
            style={{
              position: 'absolute',
              top: theme.spacing.sm,
              left: theme.spacing.sm,
              flexDirection: 'row',
              alignItems: 'center',
              columnGap: 4,
              backgroundColor: theme.colors.surface,
              borderRadius: theme.radius.pill,
              paddingHorizontal: theme.spacing.sm,
              paddingVertical: 4,
              ...theme.shadows.xs,
            }}
          >
            <Icon name={meta.icon} size="iconXs" color={meta.accent} />
            <Text variant="overline" style={{ color: accent }}>
              {t(`card.badge.${kind}`)}
            </Text>
          </View>
        )}

        {status && !resolution ? (
          <View
            style={{
              position: 'absolute',
              top: theme.spacing.sm,
              right: theme.spacing.sm,
              backgroundColor: theme.colors.surface,
              borderRadius: theme.radius.pill,
              paddingHorizontal: theme.spacing.sm,
              paddingVertical: 4,
              ...theme.shadows.xs,
            }}
          >
            <Text variant="overline" style={{ color: statusColor }}>
              {t(`status.${status}`)}
            </Text>
          </View>
        ) : null}

        {resolution ? (
          <View
            accessible
            accessibilityLabel={t(`resolution.status.${resolution}`)}
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: 0,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              columnGap: 4,
              paddingVertical: 6,
              backgroundColor:
                resolution === 'CLOSED' ? theme.colors.textMuted : theme.colors.success,
            }}
          >
            <Icon
              name={resolution === 'CLOSED' ? 'lock-closed' : 'checkmark-circle'}
              size="iconXs"
              color="onPrimary"
            />
            <Text variant="label" style={{ color: theme.colors.onPrimary }}>
              {t(`resolution.status.${resolution}`)}
            </Text>
          </View>
        ) : null}
      </View>

      {/*
        Body — the same total height as before (name 26 + species 18 + meta
        34 + spacing 24 = 102 + hairline). The meta block used to be ONE row
        of age · sex · location with no shrinking: on a ~128dp content width
        age + sex took ~114dp and pushed location past the card edge
        (clipped by `overflow: hidden`, `maxWidth: 56` never applied). Now
        age + sex share the first line and location gets its own full-width
        line (ellipsis only when it really doesn't fit); the 16dp it adds is
        taken back from the vertical spacing (padding 12/12 → 10/8, gaps
        4 → 2, meta captions 13/18 → 12/16) so the card size is unchanged.
      */}
      <View
        style={{
          paddingHorizontal: theme.spacing.md,
          paddingTop: 10,
          paddingBottom: theme.spacing.sm,
          rowGap: 2,
        }}
      >
        <Text variant="bodyStrong" numberOfLines={1} style={{ color: accent }}>
          {animal.name}
        </Text>
        <Caption numberOfLines={1}>
          {t(`species.${animal.species}`, { defaultValue: animal.species })}
          {animal.breed ? ` · ${animal.breed}` : ''}
        </Caption>

        <View
          style={{
            marginTop: 2,
            paddingTop: 2,
            borderTopWidth: theme.sizes.hairline,
            borderTopColor: theme.colors.divider,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', columnGap: 8 }}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                columnGap: 3,
                flexShrink: 1,
                minWidth: 0,
              }}
            >
              <Icon name="calendar-outline" size="iconXs" color="textMuted" />
              <Caption numberOfLines={1} style={META_TEXT}>
                {age ?? '—'}
              </Caption>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', columnGap: 3 }}>
              <Icon
                name={animal.sex === 'FEMALE' ? 'female' : 'male'}
                size="iconXs"
                color="textMuted"
              />
              <Caption numberOfLines={1} style={META_TEXT}>
                {t(`sex.${animal.sex}`, { defaultValue: animal.sex })}
              </Caption>
            </View>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', columnGap: 3 }}>
            <Icon name="location-outline" size="iconXs" color="textMuted" />
            <Caption numberOfLines={1} style={[META_TEXT, { flexShrink: 1 }]}>
              {location ?? '—'}
            </Caption>
          </View>
        </View>
      </View>
    </Pressable>
  );
}
