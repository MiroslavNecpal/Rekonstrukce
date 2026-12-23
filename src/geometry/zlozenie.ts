import { byt3kk } from '../../data/building/byt-3kk';
import type { ShelfOptions } from '../../data/building/regal';
import { CURTAIN_ID, curtainFixtures, type CurtainOptions } from '../../data/building/zaclony';
import type { DiningOptions, SofaOptions } from '../../data/building/zariadenie-nove';
import type { Building } from '../types/model';
import { withDecor } from './decor';
import { withDining } from './dining';
import { naPolici } from './naPolici';
import { withShelf } from './shelf';
import { withSofa } from './sofa';

export type Zariadenie = { sofa: SofaOptions; dining: DiningOptions; shelf: ShelfOptions; curtains: CurtainOptions; decor: Parameters<typeof withDecor>[1] };

/** byt so zariadením podľa volieb používateľa – rovnaké dáta pre 2D aj 3D */
export function zlozByt({ sofa, dining, shelf, curtains, decor }: Zariadenie): Building {
  const b = withShelf(withDining(withSofa(byt3kk, sofa), dining), shelf);
  // záclony v obývačke (voliteľné)
  const sZaclonami = { ...b, fixtures: [...(b.fixtures ?? []).filter((f) => f.id !== CURTAIN_ID), ...curtainFixtures(curtains, b.ceilingHeight)] };
  // doplnky pridané používateľom (rastliny, stromček, veci na linke)
  return withDecor(sZaclonami, naPolici(decor, shelf));
}
