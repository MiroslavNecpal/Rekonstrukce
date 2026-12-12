// Dátový model bytu. Všetky rozmery sú v milimetroch.
// Súradnice: os X doprava, os Y „hore" v pôdoryse (v 3D sa mapuje na -Z), výška je os Z (v 3D os Y).

export type Point = { x: number; y: number };

/** Stav bytu, ktorý sa zobrazuje. */
export type ViewState = 'current' | 'demolition' | 'new';

/** Životný cyklus prvku stavby voči rekonštrukcii. */
export type ElementStatus =
  | 'existing' // ostáva
  | 'demolished' // búra sa
  | 'new'; // pribúda

export type Wall = {
  id: string;
  start: Point;
  end: Point;
  /** hrúbka steny v mm */
  thickness: number;
  /** výška steny v mm; ak chýba, použije sa výška stropu */
  height?: number;
  status: ElementStatus;
  /** napr. „Ytong 100 mm", „SDK predstena" */
  material?: string;
  note?: string;
};

export type OpeningKind = 'door' | 'window' | 'balcony-door' | 'passage';

export type Opening = {
  id: string;
  wallId: string;
  kind: OpeningKind;
  /** vzdialenosť začiatku otvoru od začiatku steny (mm) */
  offset: number;
  width: number;
  height: number;
  /** výška parapetu nad podlahou (mm), pri dverách 0 */
  sill: number;
  status: ElementStatus;
};

export type Room = {
  id: string;
  /** číslo z výkresu, napr. „04" */
  number: string;
  name: string;
  /** obrys miestnosti (svetlé rozmery), v smere hodinových ručičiek alebo proti */
  outline: Point[];
  /** plocha podľa výkresu v m² – slúži na kontrolu presnosti modelu */
  drawingArea?: number;
  /** v ktorých stavoch miestnosť existuje */
  states: ViewState[];
  /** body pre režim prechádzky */
  viewpoints?: Point[];
};

export type Building = {
  id: string;
  name: string;
  /** výška stropu v mm */
  ceilingHeight: number;
  /** uhol severu v stupňoch (0 = sever hore v pôdoryse) */
  northAngle: number;
  walls: Wall[];
  openings: Opening[];
  rooms: Room[];
};

/** Ktoré prvky sú viditeľné v danom stave. */
export function isVisibleIn(status: ElementStatus, state: ViewState): boolean {
  switch (state) {
    case 'current':
      return status !== 'new';
    case 'demolition':
      return status !== 'new';
    case 'new':
      return status !== 'demolished';
  }
}
