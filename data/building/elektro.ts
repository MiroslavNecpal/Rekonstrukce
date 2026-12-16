import type { ElectroPoint } from '../../src/types/model';

/**
 * Elektroinštalácia – nové koncové prvky podľa výkresu ELEKTROINSTALACE M 1:50 (str. 7 projektu).
 * Polohy sú odčítané zo značiek výkresu (posun výkresu voči DPS: +59 / +528 mm, overené na stenách
 * a strede jedálenského stola) a pritiahnuté na líce najbližšej steny. Výšky „v. …“ z výkresu;
 * bez výšky: zásuvky 300 nad podlahou, vypínače ako stávajúce (v modeli 1100 – overiť).
 * Stávajúce zásuvky a vypínače, ktoré ostávajú, výkres nekreslí; elektro v izbe ostáva pôvodné.
 * `circuit` = označenie okruhu / ovládania zo výkresu (S1a… ovláda svetlo s rovnakým označením).
 * `face` = smer od prvku k stene (prvok je na líci steny, čelom do miestnosti).
 */
export const electro: ElectroPoint[] = [
  { id: 'e-sv-1', kind: 'light', x: 6504, y: 1249, label: "Stropné svietidlo – vývod" },
  { id: 'e-sv-2', kind: 'light', x: 7131, y: 2248, label: "Stropné svietidlo – vývod", circuit: 'S1a' },
  { id: 'e-sv-3', kind: 'light', x: 5404, y: 3244, label: "Stropné svietidlo – vývod" },
  { id: 'e-sv-4', kind: 'light', x: 7746, y: 4118, label: "Stropné svietidlo – vývod", circuit: 'S2a' },
  { id: 'e-sv-5', kind: 'light', x: 521, y: 5664, label: "Stropné svietidlo – vývod", circuit: 'S4c' },
  { id: 'e-sv-6', kind: 'light', x: 521, y: 6811, label: "Stropné svietidlo – vývod", circuit: 'S4b' },
  { id: 'e-sv-7', kind: 'light', x: 3094, y: 6868, label: "Stropné svietidlo – vývod", circuit: 'S4a' },
  { id: 'e-sv-8', kind: 'light', x: 6266, y: 7384, label: "Stropné svietidlo – vývod", circuit: 'S3c' },
  { id: 'e-sv-9', kind: 'light', x: 6561, y: 9703, label: "Stropné svietidlo – vývod", circuit: 'S3a' },
  { id: 'e-vyv-1', kind: 'outlet', x: 7761, y: 2403, z: 300, face: 'x+', label: "Vývod pre sprchovacie WC (príprava v inštalačnej predstene)" },
  { id: 'e-vyv-2', kind: 'outlet', x: 6721, y: 2714, z: 1800, face: 'y+', label: "Kábel pre LED podsvietenie zrkadla (WC)", circuit: 'S1b' },
  { id: 'e-vyv-3', kind: 'outlet', x: 8241, y: 3028, z: 1100, face: 'x+', label: "LED podsvietenie niky v sprchovom kúte", circuit: 'S2a' },
  { id: 'e-vyv-4', kind: 'outlet', x: 7746, y: 5162, z: 1800, face: 'y+', label: "Kábel pre LED podsvietenie zrkadla (kúpeľňa)", circuit: 'S2b' },
  { id: 'e-vyv-5', kind: 'outlet', x: 4457, y: 5308, z: 300, face: 'y-', label: "Príprava na osadenie zásuviek v nábytku (chladnička, mikrovlnka, rúra)" },
  { id: 'e-vyv-6', kind: 'outlet', x: 8341, y: 5392, z: 1450, face: 'x+', label: "Kábel pre LED podsvietenie horných skriniek (ovládanie pohybovým senzorom)" },
  { id: 'e-vyv-7', kind: 'outlet', x: 8341, y: 5558, z: 1450, face: 'x+', label: "Kábel pre LED podsvietenie obkladového panelu" },
  { id: 'e-vyv-8', kind: 'outlet', x: 8341, y: 6873, z: 600, face: 'x+', label: "Príprava pre varnú dosku s integrovaným odsávaním" },
  { id: 'e-zas-1', kind: 'socket', x: 6546, y: 1933, z: 300, face: 'x-', label: "Zásuvka", circuit: 'S1a,b', note: "výška neuvedená – podľa výkresu 300 nad podlahou" },
  { id: 'e-zas-2', kind: 'socket', x: 8341, y: 4434, z: 1050, face: 'x+', label: "Zásuvka" },
  { id: 'e-zas-3', kind: 'socket', x: 8341, y: 4734, z: 1050, face: 'x+', label: "Zásuvka" },
  { id: 'e-zas-4', kind: 'socket', x: 8341, y: 4884, z: 1050, face: 'x+', label: "Zásuvka" },
  { id: 'e-zas-5', kind: 'socket', x: 6376, y: 5112, z: 300, face: 'x+', label: "Zásuvka", note: "výška neuvedená – podľa výkresu 300 nad podlahou" },
  { id: 'e-zas-6', kind: 'socket', x: 6903, y: 5162, z: 700, face: 'y+', label: "Zásuvka" },
  { id: 'e-zas-7', kind: 'socket', x: 7066, y: 5162, z: 700, face: 'y+', label: "Zásuvka" },
  { id: 'e-zas-8', kind: 'socket', x: 554, y: 5308, z: 300, face: 'y-', label: "Zásuvka", circuit: 'S4c', note: "výška neuvedená – podľa výkresu 300 nad podlahou" },
  { id: 'e-zas-9', kind: 'socket', x: 704, y: 5308, z: 300, face: 'y-', label: "Zásuvka", circuit: 'S4c', note: "výška neuvedená – podľa výkresu 300 nad podlahou" },
  { id: 'e-zas-10', kind: 'socket', x: 6981, y: 5308, z: 700, face: 'y-', label: "Zásuvka" },
  { id: 'e-zas-11', kind: 'socket', x: 8341, y: 5663, z: 1100, face: 'x+', label: "Zásuvka" },
  { id: 'e-zas-12', kind: 'socket', x: 8341, y: 5813, z: 1100, face: 'x+', label: "Zásuvka" },
  { id: 'e-zas-13', kind: 'socket', x: 8341, y: 5963, z: 1100, face: 'x+', label: "Zásuvka" },
  { id: 'e-zas-14', kind: 'socket', x: 390, y: 7134, z: 300, face: 'x-', label: "Zásuvka", circuit: 'S4b', note: "výška neuvedená – podľa výkresu 300 nad podlahou" },
  { id: 'e-zas-15', kind: 'socket', x: 390, y: 7284, z: 300, face: 'x-', label: "Zásuvka", circuit: 'S4b', note: "výška neuvedená – podľa výkresu 300 nad podlahou" },
  { id: 'e-zas-16', kind: 'socket', x: 8341, y: 7864, z: 1100, face: 'x+', label: "Zásuvka" },
  { id: 'e-zas-17', kind: 'socket', x: 8341, y: 8476, z: 300, face: 'x+', label: "Zásuvka", note: "výška neuvedená – podľa výkresu 300 nad podlahou" },
  { id: 'e-zas-18', kind: 'socket', x: 8341, y: 9318, z: 500, face: 'x+', label: "Zásuvka", note: "za TV; 1× vo výške 1000 (vedené za obkladom)" },
  { id: 'e-zas-19', kind: 'socket', x: 8341, y: 9468, z: 500, face: 'x+', label: "Zásuvka", note: "za TV; 1× vo výške 1000 (vedené za obkladom)" },
  { id: 'e-zas-20', kind: 'socket', x: 8341, y: 9618, z: 500, face: 'x+', label: "Zásuvka", note: "za TV; 1× vo výške 1000 (vedené za obkladom)" },
  { id: 'e-zas-21', kind: 'socket', x: 8341, y: 9768, z: 500, face: 'x+', label: "Zásuvka", note: "za TV; 1× vo výške 1000 (vedené za obkladom)" },
  { id: 'e-zas-22', kind: 'socket', x: 4190, y: 10173, z: 250, face: 'x-', label: "Zásuvka", note: "v. 250 pri balkónových dverách – za sedacím parapetom (výška 300) – overiť, či ostane prístupná" },
  { id: 'e-vyp-1', kind: 'switch', x: 6546, y: 1933, z: 1100, face: 'x-', label: "Vypínač", circuit: 'S1a,b', note: "výška neuvedená – ako stávajúce vypínače (overiť), v modeli 1100" },
  { id: 'e-vyp-2', kind: 'switch', x: 6520, y: 4540, z: 1100, face: 'x-', label: "Vypínač", circuit: 'S2a,b', note: "v kúpeľni pri vstupe – medzi otvorom dverí (do 4462) a vysokou skriňou (od 4617); výška neuvedená – ako stávajúce vypínače (overiť), v modeli 1100" },
  { id: 'e-vyp-3', kind: 'switch', x: 869, y: 5308, z: 1100, face: 'y-', label: "Vypínač", circuit: 'S4c', note: "výška neuvedená – ako stávajúce vypínače (overiť), v modeli 1100" },
  { id: 'e-vyp-4', kind: 'switch', x: 1021, y: 5308, z: 1100, face: 'y-', label: "Vypínač", circuit: 'S4a', note: "výška neuvedená – ako stávajúce vypínače (overiť), v modeli 1100" },
  { id: 'e-vyp-5', kind: 'switch', x: 6082, y: 5308, z: 1100, face: 'y-', label: "Vypínač", circuit: 'S3c', note: "výška neuvedená – ako stávajúce vypínače (overiť), v modeli 1100" },
  { id: 'e-vyp-6', kind: 'switch', x: 6240, y: 5308, z: 1100, face: 'y-', label: "Vypínač", circuit: 'S3c' },
  { id: 'e-vyp-7', kind: 'switch', x: 390, y: 7418, z: 1100, face: 'x-', label: "Vypínač", circuit: 'S4b', note: "výška neuvedená – ako stávajúce vypínače (overiť), v modeli 1100" },
  { id: 'e-vyp-8', kind: 'switch', x: 390, y: 7617, z: 1100, face: 'x-', label: "Vypínač", circuit: 'S4b', note: "výška neuvedená – ako stávajúce vypínače (overiť), v modeli 1100" },
  { id: 'e-vyp-9', kind: 'switch', x: 2985, y: 7757, z: 1100, face: 'y+', label: "Vypínač", circuit: 'S4a', note: "výška neuvedená – ako stávajúce vypínače (overiť), v modeli 1100" },
  { id: 'e-vyp-10', kind: 'switch', x: 3117, y: 7757, z: 1100, face: 'y+', label: "Vypínač", circuit: 'S4a', note: "výška neuvedená – ako stávajúce vypínače (overiť), v modeli 1100" },
  { id: 'e-vyp-11', kind: 'switch', x: 4190, y: 7885, z: 1100, face: 'x-', label: "Vypínač", circuit: 'S3a', note: "výška neuvedená – ako stávajúce vypínače (overiť), v modeli 1100" },
];
