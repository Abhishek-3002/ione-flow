import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Register service worker safely when supported (enabled by vite-plugin-pwa)
if ('serviceWorker' in navigator && typeof window !== 'undefined') {
  import('virtual:pwa-register')
    .then(({registerSW}) => {
      registerSW({immediate: true});
    })
    .catch(() => {
      // Service worker registration skipped in unsupported environments
    });
}

createRoot(document.getElementById('root')!).render(<App />);
