import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Register offline service worker only on HTTP/HTTPS web origins when /sw.js is served as JS
// (skips file://, Tauri native, standalone PixelAnim_*.html, and SPA text/html fallbacks).
if (
  typeof window !== 'undefined' &&
  'serviceWorker' in navigator &&
  (window.location.protocol === 'https:' || window.location.protocol === 'http:') &&
  !/PixelAnim_.*\.html$/i.test(window.location.pathname) &&
  !('__TAURI_INTERNALS__' in window)
) {
  window.addEventListener('load', () => {
    fetch('/sw.js', { method: 'HEAD' })
      .then((res) => {
        const ct = res.headers.get('content-type') || '';
        if (res.ok && /javascript|ecmascript/i.test(ct)) {
          return navigator.serviceWorker.register('/sw.js', { scope: '/' });
        }
        return undefined;
      })
      .catch(() => {
        // Ignore SW registration failures in restricted iframes or private mode
      });
  });
}

createRoot(document.getElementById('root')!).render(<App />);
