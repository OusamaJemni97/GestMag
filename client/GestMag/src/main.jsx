import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './styles/index.css'
import App from './components/App.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'

const rootEl = document.getElementById('root');

window.onerror = (msg) => {
  if (rootEl) {
    rootEl.innerHTML = `<div style="padding:40px;font-family:sans-serif;"><h2 style="color:#dc2626;">Erreur</h2><pre style="background:#fef2f2;padding:16px;border-radius:8px;">${msg}</pre></div>`;
  }
};

try {
  createRoot(rootEl).render(
    <StrictMode>
      <ErrorBoundary>
        <BrowserRouter basename="/GestMag">
          <App />
        </BrowserRouter>
      </ErrorBoundary>
    </StrictMode>,
  )
} catch (e) {
  if (rootEl) {
    rootEl.innerHTML = `<div style="padding:40px;font-family:sans-serif;"><h2 style="color:#dc2626;">Erreur au chargement</h2><pre style="background:#fef2f2;padding:16px;border-radius:8px;overflow:auto;">${e.message}</pre></div>`;
  }
}
