import { useEffect, useState } from 'react';

/** Kým nie je realistický obraz stiahnutý. Obyčajné 3D sa namiesto neho neukazuje. */
export function CakanieNaObraz() {
  const [dlho, setDlho] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setDlho(true), 10_000);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className="scene-loading" role="status">
      <span className="pi pi-spin pi-spinner" aria-hidden="true" />
      {dlho ? 'Obraz sa sťahuje dlhšie než zvyčajne. Skontroluj internet, skúša sa znova samo.' : 'Načítavam realistický obraz…'}
    </div>
  );
}
