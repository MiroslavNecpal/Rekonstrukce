import { brand } from '../theme';

/**
 * Značka: písmeno R zložené ako pôdorys – stena (driek), krídlo dverí (stred),
 * oblúk otvárania dverí (bruško) a šikmá stena (nožička).
 * Zdroj pravdy pre favicon a súbory v public/brand/ – pri zmene upraviť aj tie.
 */
export function LogoMark({ size = 28, title }: { size?: number; title?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      <rect width="32" height="32" rx="8" fill={brand.purple} />
      <path d="M10.5 7.5A9 9 0 0 1 19.5 16.5" fill="none" stroke={brand.lavender} strokeWidth="2" />
      <path d="M10.5 6.5V25.5" stroke={brand.cream} strokeWidth="3" />
      <path d="M10.5 16.5H19.5" stroke={brand.cream} strokeWidth="2" />
      <path d="M15.5 16.5L22 25.5" stroke={brand.cream} strokeWidth="3" />
    </svg>
  );
}

/**
 * Názov v logu: súkromný názov (napr. adresa) sa číta z `.env.local` (VITE_LOGO_NAME, mimo gitu),
 * aby sa adresa nedostala do repa; bez neho „rekonštrukcia“.
 */
const LOGO_NAME: string = import.meta.env.VITE_LOGO_NAME || 'rekonštrukcia';

/** Značka + názov pre hornú lištu. */
export function Logo() {
  return (
    <div className="logo">
      <LogoMark size={30} />
      <div className="logo__text">
        <span className="logo__name">{LOGO_NAME}</span>
        <span className="logo__sub">3kk</span>
      </div>
    </div>
  );
}
