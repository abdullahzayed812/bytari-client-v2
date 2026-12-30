import type { ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ChatKeyboardView } from '@/components/layout/ChatKeyboardView';
import { Text } from '@/components/typography';
import { useTheme } from '@/theme';

/** Widest the panel gets on a tablet / desktop window. */
const SHEET_MAX_WIDTH = 640;

export interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  /** Title colour override (a design's section-coloured sheet heading). */
  titleColor?: string;
  children: ReactNode;
}

/**
 * Bottom-anchored panel. Phase 1 uses a plain slide-up `Modal` — no gesture
 * library dependency. A draggable variant can replace this behind the same API
 * later without touching call sites.
 */
export function BottomSheet({ visible, onClose, title, titleColor, children }: BottomSheetProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      {/*
       * Backdrop and panel are siblings (not nested Pressables) so a scrolling
       * child (e.g. a long `Select` list) owns its touches, and the panel is
       * capped at 90% of the screen so long content scrolls instead of
       * overflowing off-screen.
       */}
      {/* Lifted above the software keyboard (Android 16 edge-to-edge / iOS). */}
      <ChatKeyboardView style={{ justifyContent: 'flex-end' }}>
        <Pressable
          accessibilityLabel="Dismiss"
          onPress={onClose}
          style={[StyleSheet.absoluteFill, { backgroundColor: theme.colors.overlay }]}
        />
        <View
          style={{
            // Phones: edge to edge. Tablets / desktop web: a centred panel —
            // a 1400px-wide sheet stretches rows and actions apart.
            width: '100%',
            maxWidth: SHEET_MAX_WIDTH,
            alignSelf: 'center',
            maxHeight: '90%',
            backgroundColor: theme.colors.surface,
            borderTopLeftRadius: theme.radius.xxl,
            borderTopRightRadius: theme.radius.xxl,
            paddingHorizontal: theme.spacing.xl,
            paddingTop: theme.spacing.md,
            paddingBottom: Math.max(insets.bottom, theme.spacing.xl),
            rowGap: theme.spacing.lg,
            ...theme.shadows.overlay,
          }}
        >
          <View
            style={{
              alignSelf: 'center',
              width: 44,
              height: 5,
              borderRadius: theme.radius.pill,
              backgroundColor: theme.colors.borderStrong,
            }}
          />
          {title ? (
            <Text
              variant="title"
              weight="bold"
              style={titleColor ? { color: titleColor } : undefined}
            >
              {title}
            </Text>
          ) : null}
          {children}
        </View>
      </ChatKeyboardView>
    </Modal>
  );
}
