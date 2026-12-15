import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Linking, Pressable, View } from 'react-native';

import { Button, IconButton } from '@/components/actions';
import { Card, Chip, Divider, Icon, type IconName } from '@/components/content';
import { Alert, EmptyState, ErrorState, Loading, useToast } from '@/components/feedback';
import { Row, ScrollScreen, Section } from '@/components/layout';
import { Heading, Text } from '@/components/typography';
import { Routes } from '@/constants/routes';
import { useStartConversation } from '@/features/chat';
import { LatestPostCard } from '@/features/clinicPosts/components/LatestPostCard';
import {
  ImageCarousel,
  RatingStars,
  ReviewModal,
  useFollowOrganization,
  useLikeOrganization,
  usePublicOrganization,
  useUnfollowOrganization,
  useUnlikeOrganization,
} from '@/features/organizations';
import { OrgStoreCartButton } from '@/features/organizationStore/components';
import { useOrgStoreQuickAdd } from '@/features/organizationStore/hooks';
import { ReportLink } from '@/features/safety';
import {
  PublicVeterinaryOfficeProductCard,
  usePublicVeterinaryOfficeProducts,
} from '@/features/veterinaryOffices';
import { apiErrorMessage } from '@/lib/apiError';
import { mapsUrl } from '@/lib/maps';
import { shareText, shareUrlFor } from '@/lib/share';
import { useTheme } from '@/theme';
import { openPhone } from '@/utils';

interface InfoRowProps {
  icon: IconName;
  label: string;
  value: string;
  onPress?: () => void;
}

/** One "معلومات العيادة" row — label + icon on the trailing side, value leading. */
function InfoRow({ icon, label, value, onPress }: InfoRowProps) {
  return (
    <Row justify="space-between" align="flex-start" gap="lg">
      <Row gap="xs" style={{ flexShrink: 0 }}>
        <Icon name={icon} size="iconSm" color="primary" />
        <Text variant="label" color="textSecondary">
          {label}
        </Text>
      </Row>
      {onPress ? (
        <Pressable onPress={onPress} style={{ flexShrink: 1 }} hitSlop={4}>
          <Text color="primary" style={{ textAlign: 'left' }}>
            {value}
          </Text>
        </Pressable>
      ) : (
        <Text style={{ flex: 1, textAlign: 'left' }}>{value}</Text>
      )}
    </Row>
  );
}

interface ContactRowProps {
  icon: IconName;
  value: string;
  onPress: () => void;
  accessibilityLabel: string;
}

function ContactRow({ icon, value, onPress, accessibilityLabel }: ContactRowProps) {
  return (
    <Row justify="space-between">
      <Text style={{ flex: 1 }}>{value}</Text>
      <IconButton
        icon={icon}
        variant="filled"
        accessibilityLabel={accessibilityLabel}
        onPress={onPress}
      />
    </Row>
  );
}

const PRODUCT_PREVIEW_COUNT = 6;
const PRODUCT_CARD_WIDTH = 140;

/** A publicly-discoverable clinic's profile — no membership required. */
export default function ClinicDetailsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation('organizations');
  const { t: tc } = useTranslation('common');
  const toast = useToast();
  const { organizationId } = useLocalSearchParams<{ organizationId: string }>();
  const q = usePublicOrganization(organizationId);
  const follow = useFollowOrganization(organizationId ?? '');
  const unfollow = useUnfollowOrganization(organizationId ?? '');
  const like = useLikeOrganization(organizationId ?? '');
  const unlike = useUnlikeOrganization(organizationId ?? '');
  const quickAdd = useOrgStoreQuickAdd(organizationId ?? '');
  const startConversation = useStartConversation();
  const [reviewModalVisible, setReviewModalVisible] = useState(false);
  // Clinic Store — the clinic's public product catalogue (preview strip).
  const { t: tStore } = useTranslation('organizationStore');
  const { t: tOffice } = useTranslation('veterinaryOffices');
  // Store availability (Admin store switch / seller's "receive orders" switch).
  const storeEnabled = q.data?.storeEnabled !== false;
  const ordersEnabled = storeEnabled && q.data?.ordersEnabled !== false;
  const products = usePublicVeterinaryOfficeProducts(organizationId, {
    pageSize: PRODUCT_PREVIEW_COUNT,
    // A store the Admin turned off is hidden — don't even ask for its products.
    enabled: Boolean(q.data) && storeEnabled,
  });
  const productPreview = products.products.slice(0, PRODUCT_PREVIEW_COUNT);

  if (q.isLoading) {
    return (
      <ScrollScreen padded={false}>
        <Loading fill />
      </ScrollScreen>
    );
  }
  if (q.isError || !q.data) {
    return (
      <ScrollScreen>
        <ErrorState
          error={q.error}
          title={t('discover.notFound')}
          onRetry={() => void q.refetch()}
        />
      </ScrollScreen>
    );
  }

  const org = q.data;
  const doctorNames = org.veterinarians.map((v) =>
    t('clinicDetail.doctorPrefix', { name: `${v.firstName} ${v.lastName}` }),
  );

  const toggleFollow = () => {
    const action = org.engagement.isFollowing ? unfollow : follow;
    action.mutate(undefined, {
      onError: (error) => toast.show({ message: apiErrorMessage(error), tone: 'danger' }),
    });
  };

  const isLiked = org.engagement.isLiked ?? false;
  const toggleLike = () => {
    const action = isLiked ? unlike : like;
    action.mutate(undefined, {
      onError: (error) => toast.show({ message: apiErrorMessage(error), tone: 'danger' }),
    });
  };

  // A real https link to this clinic's details route (opens the same screen).
  const onShare = () => {
    const url = shareUrlFor(Routes.organizationDiscoverDetail(org.id));
    void shareText(org.name + (org.address ? `\n${org.address}` : ''), url).then((outcome) => {
      if (outcome === 'copied') toast.show({ message: tc('share.copied'), tone: 'success' });
      else if (outcome === 'unavailable')
        toast.show({ message: tc('share.unavailable'), tone: 'info' });
    });
  };

  const onDirectContact = () => {
    startConversation.mutate(
      { organizationId: org.id },
      {
        onSuccess: (conversation) => router.push(Routes.chatThread(conversation.id)),
        onError: (error) => toast.show({ message: apiErrorMessage(error), tone: 'danger' }),
      },
    );
  };

  const onBookAppointment = () => {
    router.push(Routes.clinicBookAppointment(org.id));
  };

  const socialLinks: { icon: IconName; url: string; label: string }[] = [
    ...(org.instagramUrl
      ? [{ icon: 'logo-instagram' as IconName, url: org.instagramUrl, label: 'Instagram' }]
      : []),
    ...(org.facebookUrl
      ? [{ icon: 'logo-facebook' as IconName, url: org.facebookUrl, label: 'Facebook' }]
      : []),
    ...(org.tiktokUrl
      ? [{ icon: 'logo-tiktok' as IconName, url: org.tiktokUrl, label: 'TikTok' }]
      : []),
  ];

  const hasContact = Boolean(
    org.phone || org.whatsapp || org.email || org.address || socialLinks.length > 0,
  );

  return (
    <ScrollScreen padded={false}>
      <ImageCarousel images={org.galleryUrls ?? []} />

      <View style={{ paddingHorizontal: theme.screenPadding, paddingTop: theme.spacing.lg }}>
        <Section>
          <Card padding="lg">
            {/* Title + actions share a line when they fit; otherwise the actions
                wrap below (and among themselves), never past the card edge. */}
            <Row justify="space-between" align="center" gap="md" wrap>
              <Row gap="xs" style={{ flexShrink: 0 }}>
                <Text variant="bodyStrong">{t('clinicDetail.infoTitle')}</Text>
                <Icon name="business-outline" size="iconSm" color="primary" />
              </Row>
              <Row gap="sm" wrap style={{ flexShrink: 1, maxWidth: '100%', marginStart: 'auto' }}>
                <Chip
                  label={
                    org.engagement.isFollowing
                      ? t('clinicDetail.following')
                      : t('clinicDetail.follow')
                  }
                  icon={org.engagement.isFollowing ? 'checkmark' : 'add'}
                  selected={org.engagement.isFollowing}
                  disabled={follow.isPending || unfollow.isPending}
                  onPress={toggleFollow}
                />
                <IconButton
                  icon="share-social-outline"
                  variant="soft"
                  accessibilityLabel={t('clinicDetail.shareA11y')}
                  onPress={onShare}
                />
                <View
                  accessible
                  accessibilityLabel={t('clinicDetail.verifiedBadge')}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    columnGap: theme.spacing.xs,
                    paddingHorizontal: theme.spacing.lg,
                    paddingVertical: theme.spacing.sm,
                    borderRadius: theme.radius.pill,
                    borderWidth: 1.5,
                    borderColor: theme.colors.primary,
                    backgroundColor: theme.colors.primarySoft,
                  }}
                >
                  <Icon name="shield-checkmark" size="iconXs" color="primary" />
                  <Text variant="label" color="primary">
                    {t('clinicDetail.verifiedBadge')}
                  </Text>
                </View>
              </Row>
            </Row>

            <Heading level={2} style={{ marginTop: theme.spacing.lg }}>
              {org.name}
            </Heading>

            <View style={{ marginTop: theme.spacing.xl, rowGap: theme.spacing.md }}>
              {org.specialty ? (
                <>
                  <InfoRow
                    icon="paw-outline"
                    label={t('clinicDetail.specialty')}
                    value={org.specialty}
                  />
                  <Divider spacing="md" />
                </>
              ) : null}
              {org.description ? (
                <>
                  <InfoRow
                    icon={org.specialty ? 'document-text-outline' : 'paw-outline'}
                    // Clinics registered before "تخصص العيادة" existed kept
                    // their specialty in the description.
                    label={t(org.specialty ? 'clinicDetail.about' : 'clinicDetail.specialty')}
                    value={org.description}
                  />
                  <Divider spacing="md" />
                </>
              ) : null}
              {org.address ? (
                <>
                  <InfoRow
                    icon="location-outline"
                    label={t('clinicDetail.location')}
                    value={org.address}
                    onPress={() =>
                      void Linking.openURL(
                        mapsUrl(org.address as string, org.latitude, org.longitude),
                      )
                    }
                  />
                  <Divider spacing="md" />
                </>
              ) : null}
              {org.workingHours ? (
                <>
                  <InfoRow
                    icon="time-outline"
                    label={t('clinicDetail.workingHours')}
                    value={org.workingHours}
                  />
                  <Divider spacing="md" />
                </>
              ) : null}
              {doctorNames.length > 0 ? (
                <>
                  <InfoRow
                    icon="person-outline"
                    label={t('clinicDetail.doctors')}
                    value={doctorNames.join('، ')}
                  />
                  <Divider spacing="md" />
                </>
              ) : null}
              {org.services && org.services.length > 0 ? (
                <InfoRow
                  icon="medkit-outline"
                  label={t('clinicDetail.services')}
                  value={org.services.join('، ')}
                />
              ) : null}
            </View>
          </Card>
        </Section>

        <Section>
          <Card padding="lg">
            <Row gap="xs">
              <Text variant="bodyStrong">{t('clinicDetail.ratingsTitle')}</Text>
              <Icon name="star" size="iconSm" color="primary" />
            </Row>

            <Row justify="space-between" style={{ marginTop: theme.spacing.lg }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={isLiked ? t('clinicDetail.liked') : t('clinicDetail.like')}
                accessibilityState={{ selected: isLiked }}
                onPress={toggleLike}
                style={({ pressed }) => [
                  { alignItems: 'center', rowGap: 2 },
                  pressed && { opacity: 0.7 },
                ]}
              >
                <Row gap="xs">
                  <Text variant="bodyStrong">{org.engagement.likesCount ?? 0}</Text>
                  <Icon name={isLiked ? 'heart' : 'heart-outline'} size="iconSm" color="danger" />
                </Row>
                <Text variant="caption" color="textSecondary">
                  {t('clinicDetail.likes')}
                </Text>
              </Pressable>

              <View
                style={{ width: theme.sizes.hairline, backgroundColor: theme.colors.divider }}
              />

              <View style={{ alignItems: 'center', rowGap: 2 }}>
                {org.engagement.rating != null ? (
                  <>
                    <Row gap="xs">
                      <Text variant="bodyStrong">{org.engagement.rating}</Text>
                      <RatingStars value={org.engagement.rating} size="sm" />
                    </Row>
                    <Text variant="caption" color="textSecondary">
                      {t('clinicDetail.reviewsCount', { count: org.engagement.reviewsCount })}
                    </Text>
                  </>
                ) : (
                  <Text variant="caption" color="textSecondary">
                    {t('clinicDetail.noRatingsYet')}
                  </Text>
                )}
              </View>

              <Button
                label={t('clinicDetail.rateCta')}
                variant="outline"
                size="sm"
                onPress={() => setReviewModalVisible(true)}
              />
            </Row>
            <View style={{ marginTop: theme.spacing.md }}>
              <Button
                label={t('clinicDetail.viewReviews')}
                variant="ghost"
                size="sm"
                leftIcon="chatbox-ellipses-outline"
                onPress={() => router.push(Routes.organizationReviews(org.id))}
              />
            </View>
          </Card>
        </Section>

        {/* --- Clinic posts: the latest post + "عرض الكل" (above the products) --- */}
        <Section>
          <LatestPostCard organizationId={organizationId} />
        </Section>

        {/* --- Clinic Store (hidden while the Admin has it turned off) --- */}
        {storeEnabled ? (
          <Section>
            <Row justify="space-between" align="center" gap="sm">
              <Text variant="bodyStrong" style={{ flex: 1 }}>
                {tStore('common.storeKind.CLINIC')}
              </Text>
              <OrgStoreCartButton organizationId={org.id} />
              {productPreview.length > 0 ? (
                <Text
                  variant="label"
                  color="primary"
                  onPress={() => router.push(Routes.veterinaryOfficeProducts(org.id))}
                >
                  {tOffice('detail.viewAllProducts')}
                </Text>
              ) : null}
            </Row>
            {products.isLoading ? (
              <Loading />
            ) : productPreview.length === 0 ? (
              <EmptyState icon="cube-outline" title={tOffice('detail.noProducts')} />
            ) : (
              <FlatList
                data={productPreview}
                keyExtractor={(p) => p.id}
                horizontal
                showsHorizontalScrollIndicator={false}
                style={{ marginTop: theme.spacing.md }}
                ItemSeparatorComponent={() => <View style={{ width: theme.spacing.md }} />}
                renderItem={({ item }) => (
                  <PublicVeterinaryOfficeProductCard
                    product={item}
                    width={PRODUCT_CARD_WIDTH}
                    onPress={() =>
                      router.push(Routes.veterinaryOfficeProductDetail(org.id, item.id))
                    }
                    onAddToCart={ordersEnabled ? () => quickAdd.add(item.id) : undefined}
                    adding={quickAdd.isAdding(item.id)}
                  />
                )}
              />
            )}
            {!ordersEnabled ? (
              <View style={{ marginTop: theme.spacing.md }}>
                <Alert tone="info" message={tStore('availability.ordersPaused')} />
              </View>
            ) : null}
          </Section>
        ) : null}

        {hasContact ? (
          <Section>
            <Card padding="lg">
              <Row gap="xs">
                <Text variant="bodyStrong">{t('clinicDetail.contactTitle')}</Text>
                <Icon name="headset-outline" size="iconSm" color="primary" />
              </Row>

              <View style={{ marginTop: theme.spacing.lg, rowGap: theme.spacing.lg }}>
                {org.phone ? (
                  <ContactRow
                    icon="call"
                    value={org.phone}
                    accessibilityLabel={t('clinicDetail.callA11y', { phone: org.phone })}
                    onPress={() => void openPhone(org.phone)}
                  />
                ) : null}
                {org.whatsapp ? (
                  <ContactRow
                    icon="logo-whatsapp"
                    value={org.whatsapp}
                    accessibilityLabel={t('clinicDetail.whatsappA11y', { phone: org.whatsapp })}
                    onPress={() =>
                      void Linking.openURL(`https://wa.me/${org.whatsapp?.replace(/\D/g, '')}`)
                    }
                  />
                ) : null}
                {org.email ? (
                  <ContactRow
                    icon="mail"
                    value={org.email}
                    accessibilityLabel={t('clinicDetail.emailA11y', { email: org.email })}
                    onPress={() => void Linking.openURL(`mailto:${org.email}`)}
                  />
                ) : null}
                {org.address ? (
                  <ContactRow
                    icon="location"
                    value={org.address}
                    accessibilityLabel={t('clinicDetail.locationA11y')}
                    onPress={() =>
                      void Linking.openURL(
                        mapsUrl(org.address as string, org.latitude, org.longitude),
                      )
                    }
                  />
                ) : null}
              </View>

              {socialLinks.length > 0 ? (
                <Row gap="md" style={{ marginTop: theme.spacing.lg }}>
                  {socialLinks.map((s) => (
                    <IconButton
                      key={s.label}
                      icon={s.icon}
                      variant="soft"
                      accessibilityLabel={s.label}
                      onPress={() => void Linking.openURL(s.url)}
                    />
                  ))}
                </Row>
              ) : null}
            </Card>
          </Section>
        ) : null}

        <Section>
          <Row gap="md" wrap>
            <View style={{ flexGrow: 1, flexBasis: 150 }}>
              <Button
                label={t('clinicDetail.bookAppointment')}
                variant="outline"
                leftIcon="calendar-outline"
                onPress={onBookAppointment}
                fullWidth
              />
            </View>
            <View style={{ flexGrow: 1, flexBasis: 150 }}>
              <Button
                label={t('clinicDetail.directContact')}
                variant="outline"
                leftIcon="chatbubble-ellipses-outline"
                loading={startConversation.isPending}
                onPress={onDirectContact}
                fullWidth
              />
            </View>
          </Row>
        </Section>

        {org.phone ? (
          <Section>
            <Button
              label={t('clinicDetail.call')}
              leftIcon="call"
              fullWidth
              onPress={() => void openPhone(org.phone)}
            />
          </Section>
        ) : null}
        <View style={{ alignItems: 'center', paddingBottom: theme.spacing.lg }}>
          <ReportLink targetType="ORGANIZATION" targetId={org.id} />
        </View>
      </View>

      <ReviewModal
        organizationId={org.id}
        visible={reviewModalVisible}
        initial={org.engagement.myReview ?? null}
        onClose={() => setReviewModalVisible(false)}
      />
    </ScrollScreen>
  );
}
