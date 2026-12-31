// Native runtime integration (Capacitor 9 on mobile, graceful no-op on web).
// Guarded by window.Capacitor.isNativePlatform() so unbundled web previews and
// single-file offline builds never attempt bare module resolution.

let hapticsMod = null;
let splashMod = null;
let appMod = null;
let statusBarMod = null;
let splashHidden = false;
let splashHideRequested = false;

function performSplashHide() {
  if (splashHidden || !isNativeApp()) return;
  let rafId = 0;
  let timerId = 0;
  const doHide = () => {
    if (splashHidden) return;
    if (rafId) cancelAnimationFrame(rafId);
    if (timerId) clearTimeout(timerId);
    // Omit fadeOutDuration so both iOS and Android 12+ use launchFadeOutDuration
    // from capacitor.config.json without triggering Android's fadeOutDuration warning.
    if (splashMod?.hide) {
      splashHidden = true;
      splashMod.hide().catch(() => {});
    } else if (window.Capacitor?.Plugins?.SplashScreen?.hide) {
      splashHidden = true;
      window.Capacitor.Plugins.SplashScreen.hide().catch(() => {});
    }
  };
  // Prefer next animation frame after first WebGL draw for zero flash, with a
  // short timeout fallback so Android 12+ onPreDrawListener can never stall hiding.
  rafId = requestAnimationFrame(doHide);
  timerId = setTimeout(doHide, 60);
}

export function isNativeApp() {
  return Boolean(typeof window !== 'undefined' && window.Capacitor?.isNativePlatform?.());
}

export async function initNative({ onPause, onResume, onBack }) {
  if (!isNativeApp()) return;

  try {
    const [{ App }, { StatusBar, Style }, { SplashScreen }, haptics] = await Promise.all([
      import('@capacitor/app'),
      import('@capacitor/status-bar'),
      import('@capacitor/splash-screen'),
      import('@capacitor/haptics'),
    ]);
    appMod = App;
    statusBarMod = StatusBar;
    splashMod = SplashScreen;
    hapticsMod = haptics;

    if (splashHideRequested && !splashHidden) {
      performSplashHide();
    }

    // Dark-glass HUD over bright surf looks best with crisp light status bar icons.
    statusBarMod.setStyle({ style: Style.Dark }).catch(() => {});
    // Android Edge-to-Edge is configured natively via EdgeToEdge.enable() in MainActivity;
    // avoid invoking Android's deprecated StatusBar.setOverlaysWebView() systemUiVisibility path.
    if (window.Capacitor?.getPlatform?.() === 'ios') {
      statusBarMod.setOverlaysWebView({ overlay: true }).catch(() => {});
    }

    appMod.addListener('appStateChange', ({ isActive }) => {
      if (isActive) onResume?.();
      else onPause?.();
    });

    // Hardware back navigation: dismiss active modals/rides first, then
    // hand control back to the OS on the root screen so users are never trapped.
    appMod.addListener('backButton', () => {
      const handled = onBack ? onBack() : false;
      if (!handled) {
        appMod.minimizeApp().catch(() => appMod.exitApp());
      }
    });
  } catch {
    // Running inside a web preview or a runtime without native plugins.
  }
}

export function hideSplash() {
  if (splashHideRequested) return;
  splashHideRequested = true;
  if (!isNativeApp()) return;
  performSplashHide();
}

export function haptic(kind = 'light') {
  if (hapticsMod?.Haptics) {
    const { Haptics, ImpactStyle, NotificationType } = hapticsMod;
    if (kind === 'success') {
      Haptics.notification({ type: NotificationType.Success }).catch(() => {});
    } else if (kind === 'warning') {
      Haptics.notification({ type: NotificationType.Warning }).catch(() => {});
    } else if (kind === 'error') {
      Haptics.notification({ type: NotificationType.Error }).catch(() => {});
    } else if (kind === 'heavy') {
      Haptics.impact({ style: ImpactStyle.Heavy }).catch(() => {});
    } else if (kind === 'medium') {
      Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {});
    } else {
      Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
    }
    return;
  }
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    const ms = kind === 'heavy' || kind === 'error' ? 35 : kind === 'medium' ? 20 : 10;
    try { navigator.vibrate(ms); } catch {}
  }
}
