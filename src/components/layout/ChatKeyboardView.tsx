import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Keyboard,
  LayoutAnimation,
  Platform,
  View,
  type KeyboardEvent,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

export interface ChatKeyboardViewProps {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}

/**
 * Flex-1 container for a chat screen's message list + composer that keeps the
 * composer directly above the software keyboard. Its bottom padding equals the
 * part of the keyboard that actually overlaps this view, so the list above
 * shrinks (and stays scrollable) instead of being covered.
 *
 * Why not `KeyboardAvoidingView`:
 * - Android: the app targets SDK 36, so Android 16+ forces edge-to-edge (the
 *   `windowOptOutEdgeToEdgeEnforcement` opt-out only works on Android 15) and
 *   `adjustResize` no longer shrinks the window — the keyboard simply covers
 *   the bottom of the screen. Older versions still resize, so no padding there.
 * - iOS: overlap is measured in window coordinates, so it is correct whatever
 *   sits above the view (header, safe area, banners) — no magic offset.
 *
 * Web renders a plain flex View (unchanged behaviour).
 */
export function ChatKeyboardView({ children, style }: ChatKeyboardViewProps) {
  if (Platform.OS === 'web') {
    return <View style={[{ flex: 1 }, style]}>{children}</View>;
  }
  return Platform.OS === 'ios' ? (
    <IosChatKeyboardView style={style}>{children}</IosChatKeyboardView>
  ) : (
    <AndroidChatKeyboardView style={style}>{children}</AndroidChatKeyboardView>
  );
}

function animateWith(e: KeyboardEvent): void {
  const duration = e.duration && e.duration > 10 ? e.duration : 10;
  LayoutAnimation.configureNext({
    duration,
    update: { duration, type: LayoutAnimation.Types[e.easing] ?? LayoutAnimation.Types.keyboard },
  });
}

function IosChatKeyboardView({ children, style }: ChatKeyboardViewProps) {
  const ref = useRef<View>(null);
  const [inset, setInset] = useState(0);

  useEffect(() => {
    const onFrame = (e: KeyboardEvent) => {
      const keyboardTop = e.endCoordinates.screenY;
      // The outer frame is fixed by flex:1 — our own padding never changes it.
      ref.current?.measureInWindow((_x, y, _w, h) => {
        const next = Math.max(0, Math.round(y + h - keyboardTop));
        setInset((prev) => {
          if (prev !== next) animateWith(e);
          return next;
        });
      });
    };
    const onHide = (e: KeyboardEvent) => {
      setInset((prev) => {
        if (prev !== 0) animateWith(e);
        return 0;
      });
    };
    const subs = [
      Keyboard.addListener('keyboardWillChangeFrame', onFrame),
      Keyboard.addListener('keyboardWillHide', onHide),
    ];
    return () => subs.forEach((s) => s.remove());
  }, []);

  return (
    <View ref={ref} style={[{ flex: 1, paddingBottom: inset }, style]}>
      {children}
    </View>
  );
}

/** Android 16 (API 36) is the first version where this app can't opt out of edge-to-edge. */
const ANDROID_EDGE_TO_EDGE = Platform.OS === 'android' && Number(Platform.Version) >= 36;

function AndroidChatKeyboardView({ children, style }: ChatKeyboardViewProps) {
  // RN reports `height` = IME inset minus the navigation-bar inset, which is
  // exactly the overlap for a view sitting above the bottom safe-area inset.
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  // Height while the keyboard is hidden vs now: if the window was resized
  // anyway (adjustResize honoured), the shrink already makes room for it.
  const restHeight = useRef(0);
  const [height, setHeight] = useState(0);

  useEffect(() => {
    const subs = [
      Keyboard.addListener('keyboardDidShow', (e) => setKeyboardHeight(e.endCoordinates.height)),
      Keyboard.addListener('keyboardDidHide', () => setKeyboardHeight(0)),
    ];
    return () => subs.forEach((s) => s.remove());
  }, []);

  const onLayout = (e: LayoutChangeEvent) => {
    const h = e.nativeEvent.layout.height;
    if (keyboardHeight === 0) restHeight.current = h;
    setHeight(h);
  };

  const shrink = keyboardHeight > 0 ? Math.max(0, restHeight.current - height) : 0;
  const inset =
    keyboardHeight > 0 && ANDROID_EDGE_TO_EDGE
      ? Math.max(0, Math.round(keyboardHeight - shrink))
      : 0;

  return (
    <View onLayout={onLayout} style={[{ flex: 1, paddingBottom: inset }, style]}>
      {children}
    </View>
  );
}
