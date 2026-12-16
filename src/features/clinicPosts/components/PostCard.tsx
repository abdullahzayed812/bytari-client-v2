import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Avatar } from '@/components/content';
import { Text } from '@/components/typography';
import { formatDateTime } from '@/utils/format';

import type { ClinicPost } from '../types';

import { PostMediaGrid } from './PostMediaGrid';

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

/**
 * `.bp18-card` — author row (clinic logo + name + date, status pill in
 * management), "مثبت", title, body, media and the view count. Management
 * passes `actions` (edit / pin / publish / delete); the public feed passes
 * `onOpen` and an optional `bodyLines` clamp.
 */
export function PostCard({
  post,
  manage,
  onOpen,
  bodyLines,
  maxImages,
  actions,
  onToggleLike,
  onOpenComments,
  testID,
}: {
  post: ClinicPost;
  manage?: boolean;
  onOpen?: () => void;
  bodyLines?: number;
  maxImages?: number;
  actions?: {
    key: string;
    icon: IoniconName;
    label: string;
    onPress: () => void;
    danger?: boolean;
    busy?: boolean;
  }[];
  /** Public view: the "إعجاب" toggle (shown when given). */
  onToggleLike?: () => void;
  /** Public view: opens the comments sheet (shown when given). */
  onOpenComments?: () => void;
  testID?: string;
}) {
  const { t } = useTranslation('clinicDashboard');
  const published = post.status === 'PUBLISHED';
  const when = post.publishedAt && !manage ? post.publishedAt : post.updatedAt;
  const head = (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', columnGap: 10 }}>
        <Avatar uri={post.author.logoUrl} name={post.author.name} size={42} />
        <View style={{ flex: 1 }}>
          <Text weight="bold" numberOfLines={1} style={{ fontSize: 13 }}>
            {post.author.name}
          </Text>
          <Text style={{ fontSize: 10, color: '#74877e', marginTop: 3 }}>
            {formatDateTime(when)}
          </Text>
        </View>
        {manage ? (
          <View
            style={{
              borderRadius: 8,
              paddingHorizontal: 8,
              paddingVertical: 4,
              backgroundColor: published ? '#e1f4e9' : '#fff0d8',
            }}
          >
            <Text style={{ fontSize: 10, color: published ? '#087b58' : '#986219' }}>
              {published ? t('posts.statusPublished') : t('posts.statusDraft')}
            </Text>
          </View>
        ) : null}
      </View>
      {post.pinned ? (
        <Text style={{ fontSize: 11, color: '#7b5baa', marginTop: 10 }}>
          {`📌 ${t('posts.pinnedBadge')}`}
        </Text>
      ) : null}
      {post.title ? (
        <Text weight="bold" style={{ fontSize: 15, marginTop: 8 }}>
          {post.title}
        </Text>
      ) : null}
      {post.body ? (
        <Text numberOfLines={bodyLines} style={{ fontSize: 13, lineHeight: 24, marginTop: 6 }}>
          {post.body}
        </Text>
      ) : null}
    </>
  );
  return (
    <View
      testID={testID}
      style={{
        padding: 14,
        backgroundColor: '#fff',
        borderWidth: 1,
        borderColor: '#e0e8e4',
        borderRadius: 15,
        rowGap: 10,
      }}
    >
      {onOpen ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={post.title ?? post.author.name}
          onPress={onOpen}
        >
          {head}
        </Pressable>
      ) : (
        <View>{head}</View>
      )}
      <PostMediaGrid media={post.media} max={maxImages} />
      {/* `.bp18-counts`: المشاهدات · الإعجابات · التعليقات */}
      <View
        testID={testID ? `${testID}-counts` : undefined}
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          gap: 5,
          borderTopWidth: 1,
          borderTopColor: '#edf0ee',
          paddingTop: 9,
        }}
      >
        <Text style={{ fontSize: 10, color: '#71867a' }}>
          {t('posts.views', { count: post.viewCount })}
        </Text>
        <Text style={{ fontSize: 10, color: '#71867a' }}>
          {t('posts.likes', { count: post.likeCount ?? 0 })}
        </Text>
        <Text style={{ fontSize: 10, color: '#71867a' }}>
          {t('posts.comments', { count: post.commentCount ?? 0 })}
        </Text>
        {post.media.length > 0 ? (
          <Text style={{ fontSize: 10, color: '#71867a' }}>
            {t('posts.attachments', { count: post.media.length })}
          </Text>
        ) : null}
      </View>
      {onToggleLike || onOpenComments ? (
        <View
          style={{
            flexDirection: 'row',
            gap: 6,
            borderTopWidth: 1,
            borderTopColor: '#edf0ee',
            paddingTop: 9,
          }}
        >
          {onToggleLike ? (
            <EngageButton
              icon={post.likedByMe ? 'heart' : 'heart-outline'}
              label={post.likedByMe ? t('posts.unlike') : t('posts.like')}
              text={t('posts.like')}
              active={post.likedByMe === true}
              onPress={onToggleLike}
              testID={`post-like-${post.id}`}
            />
          ) : null}
          {onOpenComments ? (
            <EngageButton
              icon="chatbubble-outline"
              label={t('posts.comment')}
              text={t('posts.comment')}
              onPress={onOpenComments}
              testID={`post-comments-${post.id}`}
            />
          ) : null}
        </View>
      ) : null}
      {actions && actions.length > 0 ? (
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            gap: 6,
            borderTopWidth: 1,
            borderTopColor: '#edf0ee',
            paddingTop: 9,
          }}
        >
          {actions.map((a) => (
            <Pressable
              key={a.key}
              accessibilityRole="button"
              accessibilityLabel={a.label}
              disabled={a.busy}
              onPress={a.onPress}
              testID={`post-${a.key}-${post.id}`}
              style={({ pressed }) => ({
                flex: 1,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                columnGap: 4,
                borderRadius: 8,
                backgroundColor: a.danger ? '#fdecec' : '#f1f6f3',
                paddingVertical: 9,
                paddingHorizontal: 5,
                opacity: pressed || a.busy ? 0.7 : 1,
              })}
            >
              <Ionicons name={a.icon} size={15} color={a.danger ? '#c43d3d' : '#087b58'} />
              <Text weight="bold" style={{ fontSize: 11, color: a.danger ? '#c43d3d' : '#087b58' }}>
                {a.label}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** `.bp18-actions button` look; red heart when the viewer liked the post. */
function EngageButton({
  icon,
  label,
  text,
  active,
  onPress,
  testID,
}: {
  icon: IoniconName;
  label: string;
  text: string;
  active?: boolean;
  onPress: () => void;
  testID: string;
}) {
  const color = active ? '#c43d5a' : '#087b58';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => ({
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        columnGap: 4,
        borderRadius: 8,
        backgroundColor: active ? '#fdeef1' : '#f1f6f3',
        paddingVertical: 9,
        paddingHorizontal: 5,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Ionicons name={icon} size={16} color={color} />
      <Text weight="bold" style={{ fontSize: 11, color }}>
        {text}
      </Text>
    </Pressable>
  );
}
