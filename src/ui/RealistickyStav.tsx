import { useRealisticky } from '../store/realisticky';

/** Priebeh prípravy fotiek; vidno ho iba v `npm run fotky`, bežná appka nič nepočíta. */
export function RealistickyStav() {
  const priprava = useRealisticky((s) => s.priprava);
  if (!priprava) return null;
  return (
    <div className="realisticky-stav" role="status">
      <span className="pi pi-spin pi-spinner" aria-hidden="true" /> {priprava}
    </div>
  );
}
