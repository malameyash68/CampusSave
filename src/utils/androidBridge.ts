import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';

export function isNativeAndroid(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export function syncSystemBarColor(theme: 'light' | 'dark') {
  const color = theme === 'dark' ? '#020617' : '#047857';
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', color);
  }
}

export function registerAndroidBackHandler(onBack: () => boolean): () => void {
  if (!Capacitor.isNativePlatform()) {
    return () => {};
  }

  let cleanupListener: (() => void) | null = null;
  CapApp.addListener('backButton', ({ canGoBack }) => {
    const handled = onBack();
    if (handled) return;
    if (canGoBack) {
      window.history.back();
    } else {
      void CapApp.exitApp();
    }
  })
    .then((handle) => {
      cleanupListener = () => {
        void handle.remove();
      };
    })
    .catch(() => {
      // Ignore listener setup failures on non-Android environments
    });

  return () => {
    cleanupListener?.();
  };
}
