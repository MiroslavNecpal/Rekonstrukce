import type { Decor } from './povrchy';

/**
 * Farby záclon a závesov (orientačné odtiene látok; Cloud Dancer = PANTONE 11-4201 TCX,
 * farba roka 2026). `opacity` = priehľadnosť v 3D: záclona prepúšťa, záves zatieni.
 */
export const CURTAIN_DECORS: (Decor & { opacity: number })[] = [
  { id: 'zaclona-cloud-dancer', nazov: 'PANTONE 11-4201 Cloud Dancer – záclona', farba: '#F0EEE9', opacity: 0.6 },
  { id: 'zaclona-biela', nazov: 'Biela – záclona', farba: '#F7F7F4', opacity: 0.55 },
  { id: 'zaclona-krem', nazov: 'Krémová – záclona', farba: '#EFE6D2', opacity: 0.6 },
  { id: 'zaclona-len', nazov: 'Prírodný ľan – záclona', farba: '#D9CDB8', opacity: 0.65 },
  { id: 'zaclona-siva', nazov: 'Svetlosivá – záclona', farba: '#D3D3CF', opacity: 0.6 },
  { id: 'zaves-cloud-dancer', nazov: 'PANTONE 11-4201 Cloud Dancer – záves', farba: '#F0EEE9', opacity: 0.96 },
  { id: 'zaves-piesok', nazov: 'Piesková – záves', farba: '#C9BBA2', opacity: 0.96 },
  { id: 'zaves-olivova', nazov: 'Olivová – záves', farba: '#6F7A41', opacity: 0.97 },
  { id: 'zaves-terakota', nazov: 'Terakotová – záves', farba: '#A85B42', opacity: 0.97 },
  { id: 'zaves-antracit', nazov: 'Antracitová – záves', farba: '#45474A', opacity: 0.98 },
].map((d) => ({
  ...d,
  drsnost: 1,
  typ: d.id.startsWith('zaclona') ? 'Záclony (priesvitné)' : 'Závesy (nepriesvitné)',
  kategoria: 'Textil',
  znacka: 'Záclony a závesy',
}));

export const curtainOpacity = (id: string) => CURTAIN_DECORS.find((d) => d.id === id)?.opacity;
