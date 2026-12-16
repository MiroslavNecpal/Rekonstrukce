import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { PrimeReactProvider } from 'primereact/api';
import 'primeicons/primeicons.css';
import './index.css';
import App from './App.tsx';
import { applyTheme, loadThemeMode, resolveTheme } from './themeMode';

// vzhľad hneď pri štarte (bez bliknutia svetlej témy)
applyTheme(resolveTheme(loadThemeMode()));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PrimeReactProvider>
      <App />
    </PrimeReactProvider>
  </StrictMode>,
);
