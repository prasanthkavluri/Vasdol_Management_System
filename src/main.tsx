import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '@fontsource-variable/inter';
import './index.css';
import App from './App';
import { ToastHost } from './components/ToastHost';

// Clear any legacy demo localStorage keys from earlier versions.
try {
  localStorage.removeItem('edusphere-erp-v3');
  localStorage.removeItem('edusphere-auth-v1');
} catch {
  // ignore storage access errors
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
      <ToastHost />
    </BrowserRouter>
  </StrictMode>,
);
