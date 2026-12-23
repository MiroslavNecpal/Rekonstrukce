/**
 * Poloha slnka (zjednodušený astronomický výpočet, presnosť ~1°) a nastavenie scén.
 * Byt je v Prahe: 50,1° s. š., 14,5° v. d., stredoeurópsky čas.
 */

export const LATITUDE = 50.1;
export const LONGITUDE = 14.5;

export type SunPosition = {
  /** výška nad obzorom v stupňoch */
  elevation: number;
  /** azimut v stupňoch od severu v smere hodinových ručičiek */
  azimuth: number;
};

const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

/**
 * @param dayOfYear 1–365
 * @param hour miestny čas (CET/CEST podľa `utcOffset`), napr. 13.5
 */
export function sunPosition(dayOfYear: number, hour: number, utcOffset: number, lat = LATITUDE, lon = LONGITUDE): SunPosition {
  const g = (2 * Math.PI * (dayOfYear - 1 + (hour - 12) / 24)) / 365;
  // deklinácia a časová rovnica (NOAA, Spencer)
  const decl =
    0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) +
    0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const eqTime =
    229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const solarMinutes = hour * 60 + eqTime + 4 * lon - 60 * utcOffset;
  const hourAngle = rad(solarMinutes / 4 - 180);
  const phi = rad(lat);
  const cosZen = Math.sin(phi) * Math.sin(decl) + Math.cos(phi) * Math.cos(decl) * Math.cos(hourAngle);
  const zenith = Math.acos(Math.max(-1, Math.min(1, cosZen)));
  const elevation = 90 - deg(zenith);
  const az = Math.atan2(
    Math.sin(hourAngle),
    Math.cos(hourAngle) * Math.sin(phi) - Math.tan(decl) * Math.cos(phi),
  );
  const azimuth = (deg(az) + 180 + 360) % 360;
  return { elevation, azimuth };
}

/**
 * Smer k slnku v súradniciach three.js (jednotkový vektor).
 * `northAngle`: o koľko stupňov je sever v pôdoryse otočený v smere hodinových ručičiek od „hore".
 */
export function sunDirection(sun: SunPosition, northAngle: number): [number, number, number] {
  const phi = rad(northAngle + sun.azimuth);
  const el = rad(sun.elevation);
  const planX = Math.sin(phi) * Math.cos(el);
  const planY = Math.cos(phi) * Math.cos(el);
  return [planX, Math.sin(el), -planY];
}

export type SceneId = 'morning' | 'summer' | 'winter' | 'evening' | 'neutral';

export type ScenePreset = {
  label: string;
  dayOfYear: number;
  hour: number;
  utcOffset: number;
  /** sila priameho slnka (0 = zamračené) */
  sunIntensity: number;
  sunColor: string;
  ambient: number;
  skyColor: string;
  groundColor: string;
  /** pozadie v režime domček */
  background: string;
  /** zákal oblohy pre shader Sky */
  turbidity: number;
};

export const scenes: Record<SceneId, ScenePreset> = {
  morning: {
    label: 'Ráno',
    dayOfYear: 105, // 15. apríl
    hour: 8,
    utcOffset: 2,
    sunIntensity: 2.4,
    sunColor: '#ffe2bf',
    ambient: 0.55,
    skyColor: '#dfe8f2',
    groundColor: '#d9cfc2',
    background: '#F6F8E6',
    turbidity: 6,
  },
  summer: {
    label: 'Leto, slnečno',
    dayOfYear: 182, // 1. júl
    hour: 17, // slnko už svieti do západných okien obývačky a spálne
    utcOffset: 2,
    sunIntensity: 3.2,
    sunColor: '#fff6e8',
    ambient: 0.7,
    skyColor: '#e3eef8',
    groundColor: '#dcd2c4',
    background: '#FBFCEF',
    turbidity: 4,
  },
  winter: {
    label: 'Zima, zamračené',
    dayOfYear: 15, // 15. január
    hour: 12,
    utcOffset: 1,
    sunIntensity: 0.25,
    sunColor: '#eef1f5',
    ambient: 1.15,
    skyColor: '#e6e9ed',
    groundColor: '#cfd2d4',
    background: '#ECEEE6',
    turbidity: 18,
  },
  evening: {
    label: 'Večer',
    dayOfYear: 263, // 20. september
    hour: 18.6,
    utcOffset: 2,
    sunIntensity: 1.6,
    sunColor: '#ffb27a',
    ambient: 0.4,
    skyColor: '#f1d9c6',
    groundColor: '#bfae9f',
    background: '#F2ECE2',
    turbidity: 9,
  },
  // rovnomerné denné svetlo bez priameho slnka – na porovnávanie farieb dekorov
  neutral: {
    label: 'Verné farby',
    dayOfYear: 182,
    hour: 12,
    utcOffset: 2,
    sunIntensity: 0,
    sunColor: '#ffffff',
    ambient: 1.15,
    skyColor: '#eef0f2',
    groundColor: '#d6d3ce',
    background: '#F6F7EE',
    turbidity: 10,
  },
};
