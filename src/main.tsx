import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Silence expected benign Vite HMR websocket connection failures in sandbox environment
if (typeof window !== 'undefined') {
  const ignoreErrors = [
    'WebSocket',
    'failed to connect to websocket',
    'WebSocket closed without opened'
  ];
  
  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason?.message || event.reason?.description || String(event.reason || '');
    if (ignoreErrors.some(errMsg => reason.includes(errMsg))) {
      event.preventDefault();
      event.stopPropagation();
    }
  });

  window.addEventListener('error', (event) => {
    const message = event.message || '';
    if (ignoreErrors.some(errMsg => message.includes(errMsg))) {
      event.preventDefault();
      event.stopPropagation();
    }
  }, true);
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
