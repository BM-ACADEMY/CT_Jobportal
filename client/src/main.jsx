import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { initPwa } from './utils/pwa'
import { installUploadLinkGuard } from './utils/signedFiles'
import { rememberAndroidApp } from './utils/androidApp'

rememberAndroidApp()
initPwa()
installUploadLinkGuard()

// A route chunk hash-named from a previous deploy can 404 (or get served as index.html
// by the SPA rewrite) once a new build removes it. Vite fires this event when a lazy
// import() fails to load; reload once to pick up the current build's asset manifest.
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  if (sessionStorage.getItem('reloaded-after-preload-error')) return;
  sessionStorage.setItem('reloaded-after-preload-error', '1');
  window.location.reload();
});

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
