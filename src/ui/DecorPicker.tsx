import { useState } from 'react';
import { FitDropdown as Dropdown } from './FitDropdown';
import { officialName, swatch, type Option } from './surfaceOptions';
import { previewStyle } from './preview';

/** „všetky“ vo voliteľnom filtri */
const ALL = '__vsetky';

const count = (n: number) => `${n} ${n === 1 ? 'dekor' : n < 5 ? 'dekory' : 'dekorov'}`;

/** voliteľné filtre podľa značky: typ dekoru, odtieň a použitie (dosky, pracovné dosky, zásteny…) */
const FILTERS = [
  { key: 'cat', label: 'Typ', of: (o: Option) => (o.cat ? [o.cat] : []) },
  { key: 'tone', label: 'Odtieň', of: (o: Option) => (o.tone ? [o.tone] : []) },
  { key: 'uses', label: 'Použitie', of: (o: Option) => o.uses ?? [] },
] as const;
type FilterKey = (typeof FILTERS)[number]['key'];

/**
 * Výber dekoru v troch krokoch: 1. značka (Egger, Kronospan…), 2. nepovinné filtre podľa značky
 * (typ, odtieň, použitie – iba tie, ktoré značka rozlišuje), 3. konkrétny dekor (s vyhľadávaním).
 * Pri zmene značky sa vyberie prvý dekor značky – model sa hneď prekreslí.
 */
export function DecorPicker({ value, options, label, onChange, placeholder }: { value: string; options: Option[]; label: string; onChange: (v: string) => void; placeholder?: string }) {
  const current = options.find((o) => o.value === value);
  const brands = [...new Set(options.map((o) => o.brand ?? 'Ostatné'))];
  const [brandPick, setBrandPick] = useState<string | null>(null);
  const brand = brandPick ?? current?.brand ?? brands[0];
  const [filters, setFilters] = useState<Record<FilterKey, string>>({ cat: ALL, tone: ALL, uses: ALL });

  const ofBrand = options.filter((o) => (o.brand ?? 'Ostatné') === brand);
  const active = FILTERS.map((f) => ({ ...f, values: [...new Set(ofBrand.flatMap(f.of))].sort((a, b) => a.localeCompare(b, 'sk')) })).filter((f) => f.values.length > 1);
  const matches = ofBrand.filter((o) => active.every((f) => filters[f.key] === ALL || f.of(o).includes(filters[f.key])));
  // vybraný dekor ostáva v ponuke, aj keď ho filtre skryli
  const list = current && (current.brand ?? 'Ostatné') === brand && !matches.includes(current) ? [current, ...matches] : matches;

  const brandOptions = brands.map((b) => {
    const n = options.filter((o) => (o.brand ?? 'Ostatné') === b);
    return { value: b, label: b, color: n[0].color, sub: n.length > 1 ? count(n.length) : (n[0].name ?? n[0].label) };
  });
  const pickBrand = (b: string) => {
    setBrandPick(b);
    setFilters({ cat: ALL, tone: ALL, uses: ALL });
    const first = options.find((o) => (o.brand ?? 'Ostatné') === b);
    if (first && (current?.brand ?? 'Ostatné') !== b) onChange(first.value);
  };

  return (
    <div className="surf__tile">
      <Dropdown
        value={brand}
        options={brandOptions}
        onChange={(e) => pickBrand(e.value)}
        itemTemplate={(o: Option) => (
          <div className="surf__opt">
            <span className="surf__swatch" style={{ background: `linear-gradient(135deg, ${options.filter((x) => (x.brand ?? 'Ostatné') === o.value).slice(0, 4).map((x) => x.color).join(', ')})` }} />
            <span>
              {o.label}
              <small>{o.sub}</small>
            </span>
          </div>
        )}
        valueTemplate={(o: Option | undefined) => (
          <div className="surf__opt">
            <span className="surf__tile-step">1</span>
            <span>
              Značka
              <small>{o?.label}</small>
            </span>
          </div>
        )}
        className="surf__dd"
        panelClassName="scene-panel"
        aria-label={`${label} – značka`}
      />
      {active.length > 0 && (
        <div className="surf__filters">
          {active.map((f) => (
            <Dropdown
              key={f.key}
              value={filters[f.key]}
              options={[{ value: ALL, label: `${f.label}: všetky` }, ...f.values.map((v) => ({ value: v, label: v }))]}
              onChange={(e) => setFilters((s) => ({ ...s, [f.key]: e.value }))}
              itemTemplate={(o: { value: string; label: string }) => {
                // malé vzorky dekorov s touto hodnotou (prvé 4) a ich počet; kód a názov prvého ako príklad
                const of = o.value === ALL ? ofBrand : ofBrand.filter((x) => f.of(x).includes(o.value));
                return (
                  <div className="surf__opt">
                    <span className="surf__minis" aria-hidden="true">
                      {of.slice(0, 4).map((x) => (
                        <span key={x.value} className="surf__mini" style={previewStyle(x)} />
                      ))}
                    </span>
                    <span>
                      {o.label}
                      <small>
                        {count(of.length)}
                        {of[0] ? ` · napr. ${[of[0].links?.kod, officialName(of[0])].filter(Boolean).join(' ')}` : ''}
                      </small>
                    </span>
                  </div>
                );
              }}
              valueTemplate={(o: { label: string } | undefined) => (
                <span className={`surf__filter-val${filters[f.key] !== ALL ? ' is-set' : ''}`}>{filters[f.key] !== ALL ? o?.label : `${f.label}: všetky`}</span>
              )}
              className="surf__dd surf__dd--filter"
              panelClassName="scene-panel"
              filter={f.values.length > 10}
              aria-label={`${label} – ${f.label.toLowerCase()}`}
            />
          ))}
        </div>
      )}
      <Dropdown
        value={value}
        options={list.map((o) => ({ ...o, label: o.label }))}
        onChange={(e) => onChange(e.value)}
        itemTemplate={swatch}
        valueTemplate={(o: Option | undefined) => (o ? swatch(o) : <span>{placeholder ?? 'Vyberte dekor…'}</span>)}
        className="surf__dd"
        panelClassName="scene-panel"
        filter={list.length > 8}
        filterBy="label,sub"
        emptyMessage="Žiadny dekor nevyhovuje filtrom"
        aria-label={`${label} – dekor`}
      />
      {(matches.length !== ofBrand.length || active.length > 0) && <small className="surf__count">{count(matches.length)} z {ofBrand.length}</small>}
    </div>
  );
}
