import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './app/App';
import { i18nReady } from './i18n';
import './styles/index.css';

// Render once the saved language bundle is ready (English renders immediately).
i18nReady.finally(() => {
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
});
