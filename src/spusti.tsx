import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { PrimeReactProvider } from 'primereact/api';
import App from './App.tsx';
import { applyTheme, loadThemeMode, resolveTheme } from './themeMode';

/** spustí aplikáciu (iba na počítači, pozri `main.tsx`) */
export function spusti(root: HTMLElement) {
  // vzhľad hneď pri štarte (bez bliknutia svetlej témy)
  applyTheme(resolveTheme(loadThemeMode()));
  createRoot(root).render(
    <StrictMode>
      <PrimeReactProvider>
        <App />
      </PrimeReactProvider>
    </StrictMode>,
  );
}
