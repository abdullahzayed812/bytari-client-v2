import { act, render, screen } from '@testing-library/react-native';
import {
  Keyboard,
  StyleSheet,
  Text,
  type KeyboardEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { ChatKeyboardView } from '../ChatKeyboardView';

type Listener = (e: KeyboardEvent) => void;

function captureKeyboardListeners() {
  const listeners: Record<string, Listener> = {};
  jest.spyOn(Keyboard, 'addListener').mockImplementation(((name: string, cb: Listener) => {
    listeners[name] = cb;
    return { remove: jest.fn() };
  }) as unknown as typeof Keyboard.addListener);
  return listeners;
}

const kbEvent = (screenY: number, height: number): KeyboardEvent =>
  ({
    duration: 250,
    easing: 'keyboard',
    endCoordinates: { screenX: 0, screenY, width: 390, height },
    startCoordinates: { screenX: 0, screenY: 844, width: 390, height: 0 },
    isEventFromThisApp: true,
  }) as KeyboardEvent;

const paddingOf = () => {
  const root = screen.toJSON() as { props: { style: StyleProp<ViewStyle> } } | null;
  return StyleSheet.flatten(root?.props.style)?.paddingBottom ?? 0;
};

afterEach(() => jest.restoreAllMocks());

describe('ChatKeyboardView (iOS)', () => {
  it('pads by exactly the keyboard overlap measured in window coordinates, then resets', () => {
    const listeners = captureKeyboardListeners();
    render(
      <ChatKeyboardView>
        <Text testID="child">x</Text>
      </ChatKeyboardView>,
    );
    expect(paddingOf()).toBe(0);

    // View occupies y=103..810 (top inset + header above, home-indicator inset below).
    // The RN jest View mock shares one native-methods object across instances.
    const native = jest.requireActual<{ measureInWindow: jest.Mock }>(
      'react-native/jest/MockNativeMethods',
    );
    native.measureInWindow.mockImplementation(
      (cb: (x: number, y: number, w: number, h: number) => void) => cb(0, 103, 390, 707),
    );

    // Keyboard top at 508 → overlap = 810 - 508 = 302 (keyboard 336 minus 34 bottom inset).
    act(() => listeners.keyboardWillChangeFrame?.(kbEvent(508, 336)));
    expect(paddingOf()).toBe(302);

    act(() => listeners.keyboardWillHide?.(kbEvent(844, 0)));
    expect(paddingOf()).toBe(0);
  });
});
