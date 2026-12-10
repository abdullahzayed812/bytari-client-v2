import { useNavigationContainerRef } from 'expo-router';
import { useEffect, useRef } from 'react';
import { BackHandler, Platform, ToastAndroid } from 'react-native';

import { i18n } from '@/i18n';

import { createExitConfirmation } from './exitConfirmation';

/**
 * Android root Back policy — mount ONCE, in the root layout.
 *
 * React Navigation already registers its own `hardwareBackPress` listener
 * (pops whichever nested navigator can go back, tabs included per their
 * `backBehavior`). RN calls listeners newest-first, and this hook mounts
 * inside the container (child effects run before the container's), so
 * navigation gets the press first and this one only runs when nothing can
 * go back. Screen-level listeners (e.g. VerifyEmail's) register later still
 * and keep precedence; RN `Modal`s consume Back natively (`onRequestClose`).
 * `canGoBack()` is re-checked anyway so the order is not load-bearing.
 *
 * At that point the first press shows "Press back again to exit" and a
 * second press within `EXIT_CONFIRM_WINDOW_MS` exits; any navigation resets
 * the pending press. The listener is registered once (deps `[]`, live values
 * via refs) so it never re-registers ahead of navigation's listener.
 */
export function useAndroidExitConfirmation(): void {
  const navigation = useNavigationContainerRef();
  const navRef = useRef(navigation);
  navRef.current = navigation;

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const confirmation = createExitConfirmation({
      canGoBack: () => {
        const nav = navRef.current;
        return Boolean(nav?.isReady() && nav.canGoBack());
      },
      // `i18n.t` at press time, not `useTranslation`: this hook runs in the
      // root layout BEFORE i18n is initialised (the splash phase), where
      // react-i18next's hook returns early and skips its inner hooks — the
      // next render then breaks React's hook order.
      notify: () =>
        ToastAndroid.show(
          i18n.t('navigation.pressBackAgainToExit', { ns: 'common' }),
          ToastAndroid.SHORT,
        ),
      exit: () => BackHandler.exitApp(),
    });
    const sub = BackHandler.addEventListener('hardwareBackPress', confirmation.onBackPress);
    const unsubscribeState = navRef.current?.addListener?.('state', confirmation.reset);
    return () => {
      sub.remove();
      unsubscribeState?.();
    };
  }, []);
}
