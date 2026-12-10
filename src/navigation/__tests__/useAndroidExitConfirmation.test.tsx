import { renderHook } from '@testing-library/react-native';
import { BackHandler, Platform, ToastAndroid } from 'react-native';

import { useAndroidExitConfirmation } from '../useAndroidExitConfirmation';

const mockNav = {
  isReady: jest.fn(() => true),
  canGoBack: jest.fn(() => false),
  addListener: jest.fn(() => jest.fn()),
};
jest.mock('expo-router', () => ({ useNavigationContainerRef: () => mockNav }));
jest.mock('@/i18n', () => ({ i18n: { t: (k: string) => k } }));

describe('useAndroidExitConfirmation', () => {
  const originalOS = Platform.OS;
  let handlers: (() => boolean | null | undefined)[];
  let removes: jest.Mock[];

  beforeEach(() => {
    handlers = [];
    removes = [];
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_e, h) => {
      handlers.push(h);
      const remove = jest.fn();
      removes.push(remove);
      return { remove };
    });
    jest.spyOn(BackHandler, 'exitApp').mockImplementation(() => undefined);
    jest.spyOn(ToastAndroid, 'show').mockImplementation(() => undefined);
    mockNav.canGoBack.mockReturnValue(false);
    mockNav.addListener.mockClear();
  });
  afterEach(() => {
    Object.defineProperty(Platform, 'OS', { value: originalOS });
    jest.restoreAllMocks();
  });

  it('Android: registers ONE listener (even across re-renders) and cleans it up', () => {
    Object.defineProperty(Platform, 'OS', { value: 'android' });
    const { rerender, unmount } = renderHook(() => useAndroidExitConfirmation());
    rerender({});
    rerender({});
    expect(handlers).toHaveLength(1);
    expect(mockNav.addListener).toHaveBeenCalledWith('state', expect.any(Function));
    unmount();
    expect(removes[0]).toHaveBeenCalled();
  });

  it('Android: defers to navigation when it can go back, double-press exits at the root', () => {
    Object.defineProperty(Platform, 'OS', { value: 'android' });
    renderHook(() => useAndroidExitConfirmation());
    const onBack = handlers[0]!;

    mockNav.canGoBack.mockReturnValue(true);
    expect(onBack()).toBe(false);
    expect(ToastAndroid.show).not.toHaveBeenCalled();

    mockNav.canGoBack.mockReturnValue(false);
    expect(onBack()).toBe(true);
    expect(ToastAndroid.show).toHaveBeenCalledWith(
      'navigation.pressBackAgainToExit',
      ToastAndroid.SHORT,
    );
    expect(BackHandler.exitApp).not.toHaveBeenCalled();
    expect(onBack()).toBe(true);
    expect(BackHandler.exitApp).toHaveBeenCalledTimes(1);
  });

  it('iOS: registers nothing', () => {
    Object.defineProperty(Platform, 'OS', { value: 'ios' });
    renderHook(() => useAndroidExitConfirmation());
    expect(handlers).toHaveLength(0);
  });
});
