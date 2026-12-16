import { HANDLE_FIXTURES } from '../../data/catalog/uchytky';
import { SOFA_IDS } from '../../data/building/zariadenie-nove';
import { isPieceOf, surfaces, type SurfaceId } from '../../data/variants/varianty';
import type { Building, ElectroPoint, Fixture, MaterialId } from '../types/model';
import { electroNormal } from './electro';
import { pointInPolygon } from './walk';

/** Vybraný prvok v 3D (klik): kus nábytku / spotrebič alebo dvere. */
export type Selection = { kind: 'fixture'; id: string; part?: string } | { kind: 'door' | 'electro' | 'room'; id: string; label: string };

/** spoločné povrchy, ktoré sa menia podľa materiálu dielu (ak kus nemá vlastný povrch pre ten materiál) */
export const COMMON_BY_MAT: Partial<Record<MaterialId, SurfaceId>> = { hickory: 'wood', 'ceramic-red': 'accent', upholstery: 'sofa' };

/**
 * Povrchy variantu, ktoré menia vybraný kus – v poradí: vlastné povrchy kusu, spoločné podľa materiálu,
 * úchytky kuchyne. Rovnaké ako v paneli Povrchy, len bez hľadania.
 */
export function surfacesFor(f: Fixture): SurfaceId[] {
  const mats = new Set(f.parts.map((p) => p.mat));
  const own = surfaces.filter((s) => s.fixture && isPieceOf(f.id, s.fixture) && s.replaces && mats.has(s.replaces));
  const ownMats = new Set(own.map((s) => s.replaces));
  const common = [...mats].flatMap((m) => (COMMON_BY_MAT[m] && !ownMats.has(m) ? [COMMON_BY_MAT[m]!] : []));
  const handles: SurfaceId[] = (HANDLE_FIXTURES as readonly string[]).includes(f.id) ? ['kitHandles'] : [];
  return [...new Set([...own.map((s) => s.id), ...common, ...handles])];
}

/** gauč, koberec, stolík a podsedák majú aj tvar a veľkosť (panel Gauč a koberec) */
export const isSofaGroup = (id: string) => (SOFA_IDS as readonly string[]).includes(id);

export const DOOR_SURFACES: SurfaceId[] = ['doorLeaf', 'doorFrame'];

/** miestnosť (nový stav), do ktorej prvok elektroinštalácie hľadí */
export function electroRoom(b: Building, e: ElectroPoint) {
  const [nx, ny] = electroNormal(e.face);
  const q = { x: e.x + nx * 60, y: e.y + ny * 60 };
  return b.rooms.find((r) => r.states.includes('new') && pointInPolygon(q, r.outline));
}
