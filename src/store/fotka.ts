import { SHELF_DEFAULT } from '../../data/building/regal';
import { CURTAINS_DEFAULT } from '../../data/building/zaclony';
import { DINING_DEFAULT, SOFA_DEFAULT } from '../../data/building/zariadenie-nove';
import { KITCHEN_TILE_DEFAULT } from '../../data/building/dlazba-kuchyna';
import { DEFAULT_DECOR } from '../../data/catalog/doplnky';
import { presetVariants, surfaces as POVRCHY, type Variant } from '../../data/variants/varianty';
import { zlozByt } from '../geometry/zlozenie';
import { klucTvaru } from '../scene/fotky/miesta';
import type { Building } from '../types/model';

/**
 * Domček aj prechádzka sú vždy realistické fotky pôvodného zariadenia bytu. Dekory sa v nich menia
 * výmenou povrchu, presunutý, zmenený alebo otvorený nábytok do nich vkladá `scene/fotky/nabytok.ts`.
 */
let byt: Building | null = null;
export const povodnyByt = () => (byt ??= zlozByt({ sofa: SOFA_DEFAULT, dining: DINING_DEFAULT, shelf: SHELF_DEFAULT, curtains: CURTAINS_DEFAULT, decor: DEFAULT_DECOR }));
/** dvere, dvierka a dlažba v kuchyni na fotkách */
export const POVODNE = { doorsClosed: {} as Record<string, boolean>, frontsOpen: {} as Record<string, boolean>, kitTile: KITCHEN_TILE_DEFAULT };

/** povrchy, ktoré menia aj tvar: na fotke sa vymeniť nedajú */
export const meniTvar = (s: { id: string; kind: string }) => s.kind === 'handle' || s.id === 'curtain';
const varianty = new WeakMap<Variant, Variant>();
/** variant na fotke: dekory používateľa, ale úchytky a záclona pôvodné (menia tvar) */
export function variantFotky(v: Variant): Variant {
  let f = varianty.get(v);
  if (!f) {
    const surfaces = { ...v.surfaces };
    for (const s of POVRCHY) if (meniTvar(s)) surfaces[s.id] = presetVariants[0].surfaces[s.id];
    varianty.set(v, (f = { ...v, surfaces }));
  }
  return f;
}

/** kľúč tvaru, ktorý majú fotky v danom svetle */
const tvary = new Map<string, string>();
export function povodnyTvar(scene: string): string {
  let t = tvary.get(scene);
  if (!t) tvary.set(scene, (t = klucTvaru(povodnyByt(), { viewState: 'new', scene, variant: presetVariants[0], ...POVODNE })));
  return t;
}
