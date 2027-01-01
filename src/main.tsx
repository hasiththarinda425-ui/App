import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Capture beforeinstallprompt early so usePWAInstall never misses it on fast loads
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  (window as unknown as { __deferredPWAInstallPrompt?: Event }).__deferredPWAInstallPrompt = e;
});

// Promote Google Fonts stylesheet asynchronously so flaky/offline networks never block startup
try {
  const fontsLink = document.getElementById('google-fonts-css') as HTMLLinkElement | null;
  if (fontsLink) {
    if (fontsLink.sheet) {
      fontsLink.media = 'all';
    } else {
      fontsLink.addEventListener('load', () => {
        fontsLink.media = 'all';
      });
    }
  }
} catch {
  // Proceed with system Sinhala fonts cleanly
}

// Render the app first so nothing can ever block startup
createRoot(document.getElementById('root')!).render(<App />);

// Service Worker lifecycle: register immediately in production, clean up any stale dev-sw.js in dev
if ('serviceWorker' in navigator) {
  if (import.meta.env.PROD) {
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
      // Ignore registration failures gracefully (e.g., restricted preview iframes)
    });
  } else {
    navigator.serviceWorker
      .getRegistrations()
      .then((registrations) => {
        registrations.forEach((reg) => {
          const scriptUrl = reg.active?.scriptURL || reg.installing?.scriptURL || reg.waiting?.scriptURL || '';
          if (scriptUrl.includes('dev-sw.js')) {
            reg.unregister().catch(() => {});
          }
        });
      })
      .catch(() => {});
  }
}
