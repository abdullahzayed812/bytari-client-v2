/** How long a second Back press counts as "confirm exit" (ms). */
export const EXIT_CONFIRM_WINDOW_MS = 2000;

export interface ExitConfirmationDeps {
  /** True while some navigator (root or nested) still has a screen to pop. */
  canGoBack: () => boolean;
  /** Show the "press back again to exit" hint. */
  notify: () => void;
  /** Leave the app (Android: `BackHandler.exitApp`). */
  exit: () => void;
  now?: () => number;
  windowMs?: number;
}

export interface ExitConfirmation {
  /** A `hardwareBackPress` handler: `true` = consumed, `false` = let others handle it. */
  onBackPress: () => boolean;
  /** Forget a pending first press (call on every navigation change). */
  reset: () => void;
}

/**
 * Pure double-press-to-exit state machine, kept free of React / RN so it can
 * be unit-tested. It never swallows a press that navigation could handle:
 * when `canGoBack()` is true it returns `false`, so React Navigation's own
 * Back listener pops the right (possibly nested) navigator.
 */
export function createExitConfirmation({
  canGoBack,
  notify,
  exit,
  now = Date.now,
  windowMs = EXIT_CONFIRM_WINDOW_MS,
}: ExitConfirmationDeps): ExitConfirmation {
  let firstPressAt: number | null = null;
  return {
    onBackPress() {
      if (canGoBack()) {
        firstPressAt = null;
        return false;
      }
      const at = now();
      if (firstPressAt !== null && at - firstPressAt <= windowMs) {
        firstPressAt = null;
        exit();
        return true;
      }
      firstPressAt = at;
      notify();
      return true;
    },
    reset() {
      firstPressAt = null;
    },
  };
}
