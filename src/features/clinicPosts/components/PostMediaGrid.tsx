import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { ImageViewer } from '@/components/media';
import { Text } from '@/components/typography';
import { openExternalUrl } from '@/features/content/openExternal';

import type { PostMedia } from '../types';

const formatSize = (bytes: number) =>
  bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.ceil(bytes / 1024)} KB`;

/**
 * `.bp18-media` — images in a 2-column grid (a single image spans the row;
 * tap → full-screen viewer), videos and files as rows that open the signed
 * URL (player / download). `max` limits images in a preview card.
 */
export function PostMediaGrid({ media, max }: { media: PostMedia[]; max?: number }) {
  const { t } = useTranslation('clinicDashboard');
  const [viewer, setViewer] = useState<number | null>(null);
  const images = media.filter((m) => m.kind === 'IMAGE' && m.url);
  const others = media.filter((m) => m.kind !== 'IMAGE');
  const shown = max ? images.slice(0, max) : images;
  const extra = images.length - shown.length;
  if (media.length === 0) return null;
  return (
    <View style={{ rowGap: 8 }}>
      {shown.length > 0 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {shown.map((m, i) => (
            <Pressable
              key={m.storageKey}
              accessibilityRole="imagebutton"
              accessibilityLabel={m.fileName}
              onPress={() => setViewer(i)}
              style={{
                width: shown.length === 1 ? '100%' : '48.5%',
                aspectRatio: shown.length === 1 ? 4 / 3 : 1,
                borderRadius: 10,
                overflow: 'hidden',
                backgroundColor: '#eef3f0',
              }}
            >
              <Image
                source={{ uri: m.url ?? undefined }}
                style={{ width: '100%', height: '100%' }}
                contentFit="cover"
              />
              {extra > 0 && i === shown.length - 1 ? (
                <View
                  style={{
                    position: 'absolute',
                    inset: 0,
                    backgroundColor: '#00000066',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text weight="bold" style={{ color: '#fff', fontSize: 20 }}>
                    {`+${extra}`}
                  </Text>
                </View>
              ) : null}
            </Pressable>
          ))}
        </View>
      ) : null}
      {others.map((m) => (
        <Pressable
          key={m.storageKey}
          accessibilityRole="button"
          accessibilityLabel={m.fileName}
          disabled={!m.url}
          onPress={() => void openExternalUrl(m.url)}
          style={({ pressed }) => ({
            flexDirection: 'row',
            alignItems: 'center',
            columnGap: 10,
            padding: 10,
            borderRadius: 12,
            backgroundColor: '#f1f6f3',
            opacity: pressed ? 0.8 : 1,
          })}
        >
          <View
            style={{
              width: 38,
              height: 38,
              borderRadius: 10,
              backgroundColor: m.kind === 'VIDEO' ? '#e8e2fb' : '#e0f3e9',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons
              name={m.kind === 'VIDEO' ? 'play' : 'document-text-outline'}
              size={20}
              color={m.kind === 'VIDEO' ? '#6a4fc2' : '#087b58'}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text weight="bold" numberOfLines={1} style={{ fontSize: 12 }}>
              {m.fileName}
            </Text>
            <Text style={{ fontSize: 10, color: '#71867a' }}>
              {`${m.kind === 'VIDEO' ? t('posts.video') : t('posts.file')} · ${formatSize(m.sizeBytes)}`}
            </Text>
          </View>
          <Ionicons name="open-outline" size={18} color="#087b58" />
        </Pressable>
      ))}
      <ImageViewer
        visible={viewer !== null}
        images={images.map((m) => m.url as string)}
        initialIndex={viewer ?? 0}
        onClose={() => setViewer(null)}
      />
    </View>
  );
}
