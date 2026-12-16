import lightTheme from 'primereact/resources/themes/lara-light-amber/theme.css?inline';
import darkTheme from 'primereact/resources/themes/lara-dark-amber/theme.css?inline';

/** Nastavenie vzhľadu: svetlý, tmavý, alebo podľa systému (prefers-color-scheme). */
export type ThemeMode = 'light' | 'dark' | 'system';

const KEY = 'rekonstrukcia.tema.v1';

export function loadThemeMode(): ThemeMode {
  try {
    const v = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null;
    return v === 'light' || v === 'dark' || v === 'system' ? v : 'system';
  } catch {
    return 'system';
  }
}

export function saveThemeMode(m: ThemeMode) {
  try {
    localStorage.setItem(KEY, m);
  } catch {
    /* súkromné okno – nastavenie sa neuloží */
  }
}

const systemDark = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches;

/** skutočný vzhľad pre nastavenie */
export const resolveTheme = (m: ThemeMode, dark = systemDark()): 'light' | 'dark' => (m === 'system' ? (dark ? 'dark' : 'light') : m);

/**
 * Nastaví vzhľad dokumentu: `data-theme` na <html> (premenné v index.css) a téma PrimeReact
 * (svetlá / tmavá lara-amber) ako prvý <style> v hlavičke, aby ju vlastné štýly prepísali.
 */
export function applyTheme(t: 'light' | 'dark') {
  document.documentElement.dataset.theme = t;
  let el = document.getElementById('prime-theme') as HTMLStyleElement | null;
  if (!el) {
    el = document.createElement('style');
    el.id = 'prime-theme';
    document.head.prepend(el);
  }
  const css = t === 'dark' ? darkTheme : lightTheme;
  if (el.textContent !== css) el.textContent = css;
}

/** sleduje zmenu systémového vzhľadu; vráti odhlásenie */
export function watchSystemTheme(cb: () => void): () => void {
  if (typeof matchMedia === 'undefined') return () => {};
  const mq = matchMedia('(prefers-color-scheme: dark)');
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
}
