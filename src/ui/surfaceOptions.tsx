import { jungById } from '../../data/catalog/jung';
import { decorById, paints, tileById } from '../../data/catalog/povrchy';
import { handleById } from '../../data/catalog/uchytky';
import { INHERIT, surfaces, type SurfaceDef } from '../../data/variants/varianty';
import { codeFromName, eggerDetail, EGGER_URL, KRONOSPAN_URL, kronospanDetail, type DecorLinks } from '../../data/catalog/odkazy';
import { ARLO_SIZES, ARLO_URL, IRONICA_URL } from '../../data/catalog/jedalen';
import { sofaModels } from '../../data/catalog/gauce';
import { previewStyle } from './preview';

/* Ponuka povrchov a náhľad farby – spoločné pre panel Povrchy a panel Gauč a koberec. */
export const COMMON = 'Spoločný / podľa výkresu';

export type Option = {
  value: string;
  label: string;
  color: string;
  sub: string;
  type?: string;
  name?: string;
  /** dekory: značka (Egger, Kronospan…), typ, odtieň a použitie pre filtre */
  brand?: string;
  cat?: string;
  tone?: string;
  uses?: string[];
  /** kód u výrobcu a odkazy (karta dekoru) */
  links?: DecorLinks;
  /** vzor náhľadu: drevo, kameň, dlažba (s formátom), látka, jednofarebné */
  look?: 'drevo' | 'kamen' | 'dlazba' | 'latka' | 'kov' | 'farba';
  format?: [number, number];
  /** podrobnosti v karte pod výberom: [popis, hodnota] */
  details?: [string, string][];
};

const cm = (mm: number) => `${(mm / 10).toLocaleString('sk-SK')}`;

/** podrobnosti dekoru v karte: výrobok (stôl, stolička, gauč), typ, odtieň, použitie, poznámka */
export function decorDetails(id: string): [string, string][] {
  const d = decorById(id);
  if (!d) return [];
  const rows: [string, string][] = [];
  const sofa = sofaModels.find((m) => m.farby.some((f) => f.id === id));
  if (sofa) {
    rows.push(['Gauč', `${sofa.rad} (${sofa.znacka})`]);
    rows.push(['Látka', sofa.material]);
  } else if (id.startsWith('arlo-')) {
    rows.push(['Výrobok', 'rozkladací jedálenský stôl Arlo']);
    rows.push(['Priemery', `${ARLO_SIZES.map((x) => cm(x.d)).join(' / ')} cm`]);
    rows.push(['Vložka', `+${ARLO_SIZES[0].ext / 10} až +${ARLO_SIZES[ARLO_SIZES.length - 1].ext / 10} cm`]);
  } else if (id.startsWith('ironica-')) {
    rows.push(['Výrobok', 'stolička TON Ironica (ohýbané drevo)']);
    rows.push(['Drevina', id.includes('-dub-') ? 'dub' : 'buk']);
  } else if (id.startsWith('norma-')) {
    rows.push(['Výrobok', 'čalúnená stolička TeakPeak Norma']);
    rows.push(['Materiál', 'rám masívny dub, poťah Lux (polyester)']);
  } else if (id.startsWith('krylbo-')) {
    rows.push(['Výrobok', 'čalúnená stolička IKEA Krylbo']);
    rows.push(['Materiál', 'recyklovaný polyester, oceľové nohy vo farbe poťahu']);
  }
  if (d.kategoria && !sofa) rows.push(['Typ', d.kategoria]);
  if (d.odtien) rows.push(['Odtieň', d.odtien]);
  if (d.pouzitie?.length) rows.push(['Použitie', d.pouzitie.join(', ')]);
  if (d.poznamka && !d.links?.poznamka) rows.push(['Pozn.', d.poznamka]);
  return rows;
}

/** podrobnosti dlaždice v karte: kolekcia, formát, povrch, protišmyk */
function tileDetails(t: { kolekcia: string; format: [number, number]; povrch: string; protismyk: boolean; poznamka?: string }): [string, string][] {
  const rows: [string, string][] = [
    ['Kolekcia', t.kolekcia],
    ['Formát', `${t.format[0]} × ${t.format[1]} mm`],
    ['Povrch', t.povrch],
    ['Protišmyk', t.protismyk ? 'áno – vhodná aj do sprchy' : 'nie – nie na podlahu sprchy'],
    ['Na 1 m²', `${(1e6 / (t.format[0] * t.format[1])).toLocaleString('sk-SK', { maximumFractionDigits: 1 })} ks`],
  ];
  if (t.poznamka) rows.push(['Pozn.', t.poznamka]);
  return rows;
}

const NO_MAKER: DecorLinks = { poznamka: 'orientačný odtieň – bez konkrétneho výrobcu a kódu, overiť vzorkou' };

/** kód a odkazy na výrobcu pre dekor z katalógu */
export function decorLinks(id: string): DecorLinks {
  const d = decorById(id);
  if (!d) return NO_MAKER;
  if (d.znacka === 'Egger') {
    const kod = codeFromName(d.nazov, 'Egger');
    return { kod, vyrobca: 'EGGER', vyrobcaUrl: EGGER_URL, detailUrl: eggerDetail(kod) };
  }
  if (d.znacka === 'Kronospan') {
    const kod = codeFromName(d.nazov, 'Kronospan');
    return { kod, vyrobca: 'Kronospan', vyrobcaUrl: KRONOSPAN_URL, detailUrl: kronospanDetail(kod) };
  }
  if (id.startsWith('ironica-')) return { kod: id.split('-').pop()!.toUpperCase(), vyrobca: 'TON', vyrobcaUrl: 'https://www.ton.eu/', detailUrl: IRONICA_URL };
  if (id.startsWith('arlo-')) return { kod: d.nazov, vyrobca: 'TeakPeak', vyrobcaUrl: 'https://www.teakpeak.cz/', detailUrl: ARLO_URL };
  if (d.links) return d.links;
  return NO_MAKER;
}

/** vzor náhľadu podľa typu dekoru */
function decorLook(id: string): Option['look'] {
  const d = decorById(id);
  const k = d?.kategoria ?? '';
  if (id.startsWith('latka')) return 'latka';
  if (/Drevo|drevo/.test(k) || /dub|orech|hickory/i.test(id)) return 'drevo';
  if (/Kameň/.test(k)) return 'kamen';
  if (/Kov/.test(k)) return 'kov';
  return 'farba';
}

/** obklady a dlažby: výrobca podľa kolekcie */
function tileLinks(id: string, kolekcia: string, nazov: string): DecorLinks {
  if (id.startsWith('pv-')) return { kod: nazov.split(' ')[0], vyrobca: 'Primus Vitória', vyrobcaUrl: 'https://www.primusceramics.com/' };
  if (kolekcia.startsWith('CE.SI.')) return { vyrobca: 'CE.SI. Ceramica', vyrobcaUrl: 'https://www.cesi.it/', poznamka: `${kolekcia} – presný kód farby overiť u predajcu` };
  return { poznamka: `${kolekcia} – podľa renderov / orientačné, výrobca a kód nie sú určené` };
}

/** značka pre „spoločný / podľa výkresu“ – v ponuke značiek prvá */
export const INHERIT_BRAND = 'Spoločný / podľa výkresu';

/** položka ponuky pre dekor z katalógu */
export function decorOption(id: string): Option {
  const d = decorById(id)!;
  return { value: id, type: d.typ, name: d.nazov, label: d.nazov, color: d.farba, sub: d.poznamka ?? '', brand: d.znacka ?? 'Ostatné', cat: d.kategoria, tone: d.odtien, uses: d.pouzitie, links: decorLinks(id), look: decorLook(id), details: decorDetails(id) };
}

const moznosti = new WeakMap<SurfaceDef, Option[]>();
/** voľby povrchu; skladajú sa iba raz */
export function optionsFor(s: SurfaceDef): Option[] {
  let m = moznosti.get(s);
  if (!m) moznosti.set(s, (m = zlozMoznosti(s)));
  return m;
}
function zlozMoznosti(s: SurfaceDef): Option[] {
  return s.allowed().map((id) => {
    if (id === INHERIT) {
      const base = surfaces.find((x) => x.id === s.inherit);
      if (!base) return { value: id, type: COMMON, name: 'podľa výkresu', label: `podľa výkresu`, color: 'transparent', sub: s.drawing ?? '', brand: INHERIT_BRAND };
      return { value: id, type: COMMON, name: `ako ${base.label}`, label: `ako ${base.label}`, color: 'transparent', sub: base.fixture ? 'rovnaký dekor' : 'spoločný dekor nábytku', brand: INHERIT_BRAND };
    }
    if (s.kind === 'tile') {
      const t = tileById(id)!;
      return {
        value: id,
        type: t.kolekcia,
        label: `${t.kolekcia} · ${t.nazov}`,
        name: t.nazov,
        color: t.farba,
        sub: `${t.format[0]} × ${t.format[1]} · ${t.povrch}${t.protismyk ? ' · protišmyk' : ''}`,
        links: tileLinks(id, t.kolekcia, t.nazov),
        look: 'dlazba',
        format: t.format,
        details: tileDetails(t),
      };
    }
    if (s.kind === 'handle') {
      const h = handleById(id)!;
      return { value: id, type: h.typ, name: h.nazov, label: `${h.typ} · ${h.nazov}`, color: h.farba, sub: h.tvar === 'edge' ? 'profil po celej šírke čela' : h.tvar === 'knob' ? 'gombík' : `dĺžka ${h.dlzka} mm`, look: h.kov ? 'kov' : 'farba', links: { poznamka: 'typová úchytka – výrobca sa vyberie pri objednávke' } };
    }
    if (s.kind === 'jung') {
      const c = jungById(id)!;
      return { value: id, type: `Paleta ${c.paleta}`, name: c.nazov, label: `${c.nazov} (${c.kod})`, color: c.farba, sub: `JUNG Le Corbusier · paleta ${c.paleta}`, links: { kod: c.kod, vyrobca: 'JUNG', vyrobcaUrl: 'https://www.jung-group.com/' } };
    }
    if (s.kind === 'paint') {
      const pt = paints.find((x) => x.id === id);
      if (pt) return { value: id, label: `Maľba · ${pt.nazov}`, color: pt.farba, sub: pt.kod ? `${pt.kod}` : '', links: pt.links ?? { poznamka: 'orientačný odtieň maľby – presný odtieň podľa vzorkovníka zvolenej farby' } };
      const dc = decorById(id)!;
      return { value: id, label: `Dekor · ${dc.nazov}`, color: dc.farba, sub: dc.poznamka ?? '', links: decorLinks(id), look: decorLook(id), details: decorDetails(id) };
    }
    return decorOption(id);
  });
}

/** oficiálny názov bez kódu na začiatku („H1385 ST40 Dub Casella“ → „Dub Casella“) – kód je v štítku */
export function officialName(o: Option): string {
  const full = o.name ?? o.label;
  const kod = o.links?.kod;
  return kod && full.startsWith(kod + ' ') ? full.slice(kod.length + 1) : full;
}

/** položka výberu: malý náhľad vzoru, kód materiálu, oficiálny názov a pod ním značka / typ */
export const swatch = (o: Option | undefined) =>
  o ? (
    <div className="surf__opt">
      <span className="surf__swatch" style={o.color === 'transparent' ? { background: o.color } : previewStyle(o)} role="img" aria-label={`Náhľad: ${o.name ?? o.label}`} />
      <span>
        <span className="surf__opt-head">
          {o.links?.kod && o.links.kod !== officialName(o) && <span className="surf__code">{o.links.kod}</span>}
          <span className="surf__opt-name">{officialName(o)}</span>
        </span>
        {o.sub && <small>{o.sub}</small>}
      </span>
    </div>
  ) : (
    <span>—</span>
  );

