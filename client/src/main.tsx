import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import { preloadFonts } from './utils/fonts';

preloadFonts();

// Some screens have no client-side equivalent — the daily archive pages, for
// one. They are fully rendered by the server, and booting React there would
// replace the archive with the setup screen (the app's fallback for unknown
// paths). Leave those alone and let the static HTML stand.
if (window.__PRERENDERED_STATIC__ !== true) {
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
}
