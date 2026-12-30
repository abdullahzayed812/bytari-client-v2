import { forwardRef, useEffect, useImperativeHandle, useRef, type ReactNode } from 'react';
import {
  Keyboard,
  Platform,
  ScrollView,
  TextInput,
  type KeyboardEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewProps,
} from 'react-native';

import { ChatKeyboardView } from './ChatKeyboardView';

export interface FormScrollViewProps extends ScrollViewProps {
  children: ReactNode;
  /**
   * Lift the scroll area above the software keyboard (the {@link ChatKeyboardView}
   * inset). Off inside a {@link BottomSheet}, which already lifts its whole panel.
   */
  avoidKeyboard?: boolean;
}

/** Space kept between the focused field and the top of the keyboard. */
const MARGIN = 24;

/**
 * The scroll container of a form: a field near the bottom is never left under
 * the keyboard.
 *
 * - The area shrinks above the keyboard — needed since Android 16 forces
 *   edge-to-edge, where `adjustResize` no longer resizes the window, and on
 *   iOS, which never does (see {@link ChatKeyboardView}).
 * - When the keyboard opens (or moves between fields), the focused input is
 *   scrolled up until it sits above the keyboard with a small margin; the
 *   platforms do not do this reliably for a view that was resized by padding.
 *
 * Web: a plain ScrollView (the browser scrolls focused fields itself).
 */
export const FormScrollView = forwardRef<ScrollView, FormScrollViewProps>(function FormScrollView(
  { children, avoidKeyboard = true, onScroll, scrollEventThrottle, ...props },
  ref,
) {
  const scroll = useRef<ScrollView>(null);
  useImperativeHandle(ref, () => scroll.current as ScrollView);
  const offset = useRef(0);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const reveal = (e: KeyboardEvent) => {
      if (timer) clearTimeout(timer);
      // After the inset padding has been laid out.
      timer = setTimeout(() => {
        const input = TextInput.State.currentlyFocusedInput?.() as
          | { measureInWindow?: (cb: (x: number, y: number, w: number, h: number) => void) => void }
          | null
          | undefined;
        const view = scroll.current as unknown as {
          measureInWindow?: (cb: (x: number, y: number, w: number, h: number) => void) => void;
        } | null;
        if (!input?.measureInWindow || !view?.measureInWindow) return;
        input.measureInWindow((_ix, iy, _iw, ih) => {
          view.measureInWindow!((_sx, sy, _sw, sh) => {
            const keyboardTop = e.endCoordinates.screenY || sy + sh;
            const visibleBottom = Math.min(sy + sh, keyboardTop);
            const fieldBottom = iy + ih;
            if (fieldBottom + MARGIN > visibleBottom && iy >= sy) {
              scroll.current?.scrollTo({
                y: offset.current + fieldBottom + MARGIN - visibleBottom,
                animated: true,
              });
            }
          });
        });
      }, 80);
    };
    const subs = [
      Keyboard.addListener('keyboardDidShow', reveal),
      // iOS: moving to another field / a keyboard type change.
      ...(Platform.OS === 'ios' ? [Keyboard.addListener('keyboardDidChangeFrame', reveal)] : []),
    ];
    return () => {
      if (timer) clearTimeout(timer);
      subs.forEach((s) => s.remove());
    };
  }, []);

  const body = (
    <ScrollView
      ref={scroll}
      keyboardShouldPersistTaps="handled"
      scrollEventThrottle={scrollEventThrottle ?? 32}
      onScroll={(ev: NativeSyntheticEvent<NativeScrollEvent>) => {
        offset.current = ev.nativeEvent.contentOffset.y;
        onScroll?.(ev);
      }}
      {...props}
    >
      {children}
    </ScrollView>
  );
  return avoidKeyboard ? <ChatKeyboardView>{body}</ChatKeyboardView> : body;
});
