import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { Avatar } from '@/components/content';
import { DesignButton } from '@/components/designKit';
import { Alert, useToast } from '@/components/feedback';
import { Input } from '@/components/forms';
import { FormScrollView, Row } from '@/components/layout';
import { BottomSheet } from '@/components/overlays';
import { Caption, Text } from '@/components/typography';
import { withFileSize } from '@/features/chat/hooks/useChatAttachment';
import { FileUploadService } from '@/services/files/fileUploadService';
import type { LocalFile, PresignProvider } from '@/services/files/types';
import {
  isPermissionError,
  pickDocument,
  pickImages,
  pickVideo,
} from '@/services/media/mediaPickers';
import { useTheme } from '@/theme';

import { clinicPostsApi } from '../api';
import { clinicPostErrorMessage } from '../errors';
import { useClinicPostMutations } from '../hooks';
import {
  POST_BODY_MAX,
  POST_MEDIA_LIMITS,
  POST_MEDIA_MAX,
  POST_TITLE_MAX,
  type ClinicPost,
  type PostMediaKind,
  type PostStatus,
} from '../types';

const FILE_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/plain',
  'text/csv',
];

/** One attachment in the editor: already stored (`storageKey`), uploading, or failed. */
interface Draft {
  id: string;
  kind: PostMediaKind;
  fileName: string;
  /** Local preview (new) or signed URL (existing). */
  uri: string | null;
  storageKey: string | null;
  status: 'ready' | 'uploading' | 'error';
}

let seq = 0;
const nextId = () => `m${(seq += 1)}`;

/**
 * "إنشاء منشور جديد" / "تعديل المنشور" (V36 `bp18.edit`): the clinic author
 * strip, optional title, text, images / video / files (≤ 8; each uploaded at
 * once through the presigned flow, checked again by the server), then
 * "حفظ مسودة" or "نشر المنشور" ("حفظ التعديل" for a published post).
 */
export function PostEditorSheet({
  visible,
  onClose,
  organizationId,
  clinicName,
  clinicLogoUrl,
  post,
}: {
  visible: boolean;
  onClose: () => void;
  organizationId: string;
  clinicName: string;
  clinicLogoUrl?: string | null;
  post?: ClinicPost | null;
}) {
  const theme = useTheme();
  const { t } = useTranslation('clinicDashboard');
  const toast = useToast();
  const m = useClinicPostMutations(organizationId);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [media, setMedia] = useState<Draft[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<PostStatus | null>(null);

  useEffect(() => {
    if (!visible) return;
    setTitle(post?.title ?? '');
    setBody(post?.body ?? '');
    setMedia(
      (post?.media ?? []).map((x) => ({
        id: nextId(),
        kind: x.kind,
        fileName: x.fileName,
        uri: x.kind === 'IMAGE' ? x.url : null,
        storageKey: x.storageKey,
        status: 'ready',
      })),
    );
    setError(null);
  }, [visible, post]);

  const uploader = useMemo(
    () => (kind: PostMediaKind) =>
      new FileUploadService({
        requestUpload: (file: LocalFile) =>
          clinicPostsApi.presign(organizationId, {
            kind,
            filename: file.name,
            mimeType: file.mimeType,
            size: file.size ?? 0,
          }),
      } satisfies PresignProvider),
    [organizationId],
  );

  const add = async (kind: PostMediaKind, files: LocalFile[]) => {
    setError(null);
    const room = POST_MEDIA_MAX - media.length;
    if (room <= 0) {
      setError(t('posts.editor.maxFiles', { max: POST_MEDIA_MAX }));
      return;
    }
    if (files.length > room) setError(t('posts.editor.maxFiles', { max: POST_MEDIA_MAX }));
    for (const raw of files.slice(0, room)) {
      const file = await withFileSize(raw);
      if ((file.size ?? 0) > POST_MEDIA_LIMITS[kind]) {
        setError(
          t('posts.editor.tooLarge', {
            name: file.name,
            mb: Math.round(POST_MEDIA_LIMITS[kind] / 1024 / 1024),
          }),
        );
        continue;
      }
      const id = nextId();
      setMedia((s) => [
        ...s,
        {
          id,
          kind,
          fileName: file.name,
          uri: kind === 'IMAGE' ? file.uri : null,
          storageKey: null,
          status: 'uploading',
        },
      ]);
      try {
        const res = await uploader(kind).upload(file);
        setMedia((s) =>
          s.map((d) => (d.id === id ? { ...d, storageKey: res.storageKey, status: 'ready' } : d)),
        );
      } catch (e) {
        setMedia((s) => s.map((d) => (d.id === id ? { ...d, status: 'error' } : d)));
        setError(clinicPostErrorMessage(e));
      }
    }
  };

  const pick = async (kind: PostMediaKind) => {
    try {
      if (kind === 'IMAGE') {
        await add('IMAGE', await pickImages({ max: POST_MEDIA_MAX - media.length }));
      } else if (kind === 'VIDEO') {
        const v = await pickVideo({ maxDurationSeconds: 600 });
        if (v) await add('VIDEO', [v]);
      } else {
        await add('FILE', await pickDocument({ types: FILE_TYPES, multiple: true }));
      }
    } catch (e) {
      setError(isPermissionError(e) ? t('posts.editor.permission') : clinicPostErrorMessage(e));
    }
  };

  const uploading = media.some((d) => d.status === 'uploading');
  const busy = m.create.isPending || m.update.isPending;
  const submit = (status: PostStatus) => {
    setError(null);
    setSubmitting(status);
    const ready = media.filter((d) => d.status === 'ready' && d.storageKey);
    if (!title.trim() && !body.trim() && ready.length === 0) {
      setError(t('posts.errors.ORGANIZATION_POST_EMPTY'));
      return;
    }
    const input = {
      title: title.trim() || null,
      body: body.trim(),
      status,
      media: ready.map((d) => ({
        kind: d.kind,
        storageKey: d.storageKey as string,
        fileName: d.fileName,
      })),
    };
    const onSuccess = () => {
      toast.show({
        tone: 'success',
        message: status === 'PUBLISHED' ? t('posts.published') : t('posts.draftSaved'),
      });
      onClose();
    };
    const onError = (e: unknown) => setError(clinicPostErrorMessage(e));
    if (post) m.update.mutate({ postId: post.id, input }, { onSuccess, onError });
    else m.create.mutate(input, { onSuccess, onError });
  };

  const pickButton = (
    kind: PostMediaKind,
    icon: React.ComponentProps<typeof Ionicons>['name'],
    label: string,
  ) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={media.length >= POST_MEDIA_MAX}
      onPress={() => void pick(kind)}
      testID={`post-add-${kind.toLowerCase()}`}
      style={({ pressed }) => ({
        flex: 1,
        alignItems: 'center',
        rowGap: 4,
        paddingVertical: 10,
        borderRadius: 12,
        borderWidth: 1,
        borderStyle: 'dashed',
        borderColor: '#b6dec9',
        backgroundColor: '#f4faf7',
        opacity: pressed || media.length >= POST_MEDIA_MAX ? 0.6 : 1,
      })}
    >
      <Ionicons name={icon} size={20} color="#087b58" />
      <Text weight="bold" style={{ fontSize: 11, color: '#087b58' }}>
        {label}
      </Text>
    </Pressable>
  );

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={post ? t('posts.editor.editTitle') : t('posts.editor.createTitle')}
      titleColor="#087b58"
    >
      <FormScrollView
        avoidKeyboard={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ rowGap: 12 }}
      >
        <Row gap="sm" style={{ backgroundColor: '#edf6f0', padding: 10, borderRadius: 12 }}>
          <Avatar uri={clinicLogoUrl ?? null} name={clinicName} size={40} />
          <View style={{ flex: 1 }}>
            <Text weight="bold" style={{ fontSize: 13 }}>
              {clinicName}
            </Text>
            <Caption>{t('posts.editor.asClinic')}</Caption>
          </View>
        </Row>
        <Input
          label={t('posts.editor.title')}
          value={title}
          onChangeText={setTitle}
          maxLength={POST_TITLE_MAX}
          placeholder={t('posts.editor.titlePh')}
          testID="post-title"
        />
        <Input
          label={t('posts.editor.body')}
          value={body}
          onChangeText={setBody}
          maxLength={POST_BODY_MAX}
          placeholder={t('posts.editor.bodyPh')}
          multiline
          numberOfLines={5}
          testID="post-body"
        />
        <Row gap="sm">
          {pickButton('IMAGE', 'images-outline', t('posts.editor.addImages'))}
          {pickButton('VIDEO', 'videocam-outline', t('posts.editor.addVideo'))}
          {pickButton('FILE', 'attach-outline', t('posts.editor.addFiles'))}
        </Row>
        <Caption color="textMuted">{t('posts.editor.limits', { max: POST_MEDIA_MAX })}</Caption>
        {media.length > 0 ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {media.map((d) => (
              <View
                key={d.id}
                testID={`post-media-${d.status}`}
                style={{
                  width: 86,
                  height: 86,
                  borderRadius: 10,
                  overflow: 'hidden',
                  backgroundColor: '#eef3f0',
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderWidth: d.status === 'error' ? 2 : 0,
                  borderColor: '#c43d3d',
                }}
              >
                {d.kind === 'IMAGE' && d.uri ? (
                  <Image
                    source={{ uri: d.uri }}
                    style={{ width: '100%', height: '100%' }}
                    contentFit="cover"
                  />
                ) : (
                  <View style={{ alignItems: 'center', padding: 4 }}>
                    <Ionicons
                      name={d.kind === 'VIDEO' ? 'play-circle-outline' : 'document-text-outline'}
                      size={26}
                      color="#087b58"
                    />
                    <Text numberOfLines={2} style={{ fontSize: 9, textAlign: 'center' }}>
                      {d.fileName}
                    </Text>
                  </View>
                )}
                {d.status === 'uploading' ? (
                  <View
                    style={{
                      position: 'absolute',
                      inset: 0,
                      backgroundColor: '#ffffffaa',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <ActivityIndicator color={theme.colors.primary} />
                  </View>
                ) : null}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('posts.editor.remove')}
                  onPress={() => setMedia((s) => s.filter((x) => x.id !== d.id))}
                  hitSlop={6}
                  style={{
                    position: 'absolute',
                    top: 4,
                    right: 4,
                    width: 22,
                    height: 22,
                    borderRadius: 11,
                    backgroundColor: '#000000aa',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text weight="bold" style={{ color: '#fff', fontSize: 13, lineHeight: 16 }}>
                    ×
                  </Text>
                </Pressable>
              </View>
            ))}
          </View>
        ) : null}
        {error ? <Alert tone="danger" message={error} /> : null}
        <Row gap="sm">
          {post?.status === 'PUBLISHED' ? null : (
            <DesignButton
              tone="green"
              variant="outline"
              icon="document-outline"
              label={t('posts.editor.saveDraft')}
              disabled={busy || uploading}
              loading={busy && submitting === 'DRAFT'}
              onPress={() => submit('DRAFT')}
              testID="post-save-draft"
            />
          )}
          <DesignButton
            tone="green"
            icon="send"
            label={
              post?.status === 'PUBLISHED' ? t('posts.editor.saveEdit') : t('posts.editor.publish')
            }
            disabled={busy || uploading}
            loading={busy && submitting === 'PUBLISHED'}
            onPress={() => submit('PUBLISHED')}
            testID="post-publish"
          />
        </Row>
      </FormScrollView>
    </BottomSheet>
  );
}
