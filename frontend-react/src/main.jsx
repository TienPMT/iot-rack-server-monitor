import React from 'react';
import { createRoot } from 'react-dom/client';
import 'bootstrap/dist/css/bootstrap.min.css';
import 'bootstrap-icons/font/bootstrap-icons.min.css';
// Font tự host (có bộ chữ tiếng Việt), không tải từ CDN.
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import './styles/style.css';
import App from './App.jsx';
import { applyTheme, getStoredTheme } from './lib/theme.js';
import { registerServiceWorker } from './lib/pwa.js';

applyTheme(getStoredTheme());

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

registerServiceWorker();
