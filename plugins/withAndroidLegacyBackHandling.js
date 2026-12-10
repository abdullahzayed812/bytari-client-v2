/**
 * Expo config plugin — keep Android's Back press routed through
 * `Activity.onBackPressed()` so React Native (0.79) can deliver it to JS.
 *
 * Why: the app targets SDK 36. On an Android 16+ device an app targeting 36
 * gets predictive back by default, which means the system NO LONGER calls
 * `onBackPressed()` nor dispatches `KEYCODE_BACK`. RN 0.79's `ReactActivity`
 * only listens through `onBackPressed()`, so `BackHandler` / React
 * Navigation never see the press and the system finishes the activity —
 * the app "exits" from any screen, but only on Android 16 devices.
 *
 * `android:enableOnBackInvokedCallback="false"` is the documented opt-out
 * (still honoured on API 36) until RN ships OnBackPressedDispatcher support
 * (Expo SDK 54 exposes the same switch as `android.predictiveBackGestureEnabled`).
 */
const { withAndroidManifest } = require('expo/config-plugins');

module.exports = function withAndroidLegacyBackHandling(config) {
  return withAndroidManifest(config, (cfg) => {
    const app = cfg.modResults.manifest.application?.[0];
    if (app) app.$['android:enableOnBackInvokedCallback'] = 'false';
    return cfg;
  });
};
