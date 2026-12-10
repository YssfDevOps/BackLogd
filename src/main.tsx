import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter/opsz.css';
import { App } from './App';
import './styles/global.css';
import { keepUpToDate } from './utils/appUpdate';

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Root element #root not found');

// The library only exists in this browser: ask it not to evict the data.
void navigator.storage?.persist?.().catch(() => false);

keepUpToDate();

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
