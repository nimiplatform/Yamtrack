import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import { attachYamtrackMediaProvider } from './nimi/media-provider';
import './index.css';

attachYamtrackMediaProvider();

const rootEl = document.getElementById('root');
if (rootEl) {
  ReactDOM.createRoot(rootEl).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
}
