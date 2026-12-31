import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Capture beforeinstallprompt early so usePWAInstall never misses it on fast loads
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  (window as unknown as { __deferredPWAInstallPrompt?: Event }).__deferredPWAInstallPrompt = e;
});

createRoot(document.getElementById('root')!).render(<App />);
