import { jungById } from '../../data/catalog/jung';
import { decorById, paints, tileById } from '../../data/catalog/povrchy';
import { handleById } from '../../data/catalog/uchytky';
import { INHERIT, surfaces, type SurfaceDef } from '../../data/variants/varianty';
import { codeFromName, eggerDetail, EGGER_URL, KRONOSPAN_URL, kronospanDetail, type DecorLinks } from '../../data/catalog/odkazy';
import { ARLO_URL, IRONICA_URL } from '../../data/catalog/jedalen';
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
};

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
  return { value: id, type: d.typ, name: d.nazov, label: d.nazov, color: d.farba, sub: d.poznamka ?? '', brand: d.znacka ?? 'Ostatné', cat: d.kategoria, tone: d.odtien, uses: d.pouzitie, links: decorLinks(id), look: decorLook(id) };
}

export function optionsFor(s: SurfaceDef): Option[] {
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
      return { value: id, label: `Dekor · ${dc.nazov}`, color: dc.farba, sub: dc.poznamka ?? '', links: decorLinks(id), look: decorLook(id) };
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

