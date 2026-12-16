import type { ReactNode } from 'react';
import type { ViewMode } from '../store/useApp';

/** jednoduché čiarové ikony pohľadov (24 × 24, farba podľa textu) */
const paths: Record<ViewMode, ReactNode> = {
  // domček: byt bez stropu v izometrii
  dollhouse: (
    <>
      <path d="M12 3 3 8v8l9 5 9-5V8z" />
      <path d="M3 8l9 5 9-5M12 13v8" />
      <path d="M7.5 10.5v6M16.5 10.5v6" opacity="0.55" />
    </>
  ),
  // prechádzka: kráčajúca postava
  walk: (
    <>
      <circle cx="13" cy="4" r="1.8" />
      <path d="M10 21l2.2-5.5L10 12.5l1-4.5 3.5 1.5 1.5 3.5" />
      <path d="M12.2 15.5 15 18v3M11 8l-3.5 2v3" />
    </>
  ),
  // pôdorys: obrys bytu s priečkami a dverami
  '2d': (
    <>
      <path d="M3 3h18v18H3z" />
      <path d="M3 12h7M14 12h7M12 3v5M12 16v5" />
      <path d="M10 12a4 4 0 0 1 4 0" opacity="0.55" />
    </>
  ),
  // fotky: dve fotografie s horou a slnkom
  photos: (
    <>
      <rect x="6" y="3" width="15" height="13" rx="1.5" />
      <path d="M3 7v12a2 2 0 0 0 2 2h12" />
      <path d="m8 14 4-4 3 3 2-2 4 4" />
      <circle cx="16.5" cy="7" r="1.3" />
    </>
  ),
};

export function ModeIcon({ mode }: { mode: ViewMode }) {
  return (
    <svg
      className="mode-icon"
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[mode]}
    </svg>
  );
}
