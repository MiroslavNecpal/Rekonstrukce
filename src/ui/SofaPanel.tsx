import { memo, useMemo } from 'react';
import { SelectButton } from 'primereact/selectbutton';
import { Slider } from 'primereact/slider';
import { Button } from 'primereact/button';
import { FitDropdown as Dropdown } from './FitDropdown';
import { COFFEE_SHAPES, OTTOMAN_SHAPES, RUG_SHAPES, SOFA_DEFAULT, SOFA_LIMITS, SOFA_SHAPES, type CoffeeShape, type OttomanShape, type RugShape, type SofaShape } from '../../data/building/zariadenie-nove';
import { presetVariants, surfaces, type SurfaceId } from '../../data/variants/varianty';
import { sofaModel, sofaModelLabel, sofaModels, type SofaModel, type SofaModelShape } from '../../data/catalog/gauce';
import { optionsFor, swatch, type Option } from './surfaceOptions';
import { InfoCard } from './DecorCard';
import { previewStyle } from './preview';
import { sofaClashes } from '../geometry/sofa';
import { useApp } from '../store/useApp';
import type { Building } from '../types/model';

/** Pôdorys tvaru gauča (pohľad zhora, TV je vpravo) – ikonka vo výbere tvaru. */
function ShapeIcon({ shape }: { shape: SofaShape }) {
  // operadlo vľavo pri stene, sever hore; ležadlo vpravo pri sedení = dole (juh)
  const chaise = shape === 'lezadlo-vpravo' ? 'M4 4h6v12h10v6H4z' : shape === 'lezadlo-vlavo' ? 'M4 2h16v6H10v12H4z' : 'M4 2h7v20H4z';
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
      <path d={chaise} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

/** tvary gauča – prvý krok výberu; „vlastný“ gauč podľa výkresu existuje len rovný a s ležadlom */
const FAMILIES: { value: SofaModelShape; label: string; path: string }[] = [
  { value: 'rovny', label: 'Rovný', path: 'M4 2h7v20H4z' },
  { value: 'lezadlo', label: 'S ležadlom', path: 'M4 4h6v12h10v6H4z' },
  { value: 'l', label: 'Rohový „L“', path: 'M4 2h6v14h10v6H4z M10 16h10' },
  { value: 'u', label: 'Do „U“', path: 'M4 2h16v6H10v8h10v6H4z' },
];
const OWN_FAMILIES: SofaModelShape[] = ['rovny', 'lezadlo'];

/** karta modelu gauča: pôdorys tvaru vo farbe látky (klik zväčší), rozmery, materiál, odkaz na Bonami */
function SofaModelCard({ model, colourId }: { model: SofaModel; colourId: string }) {
  const colour = model.farby.find((f) => f.id === colourId) ?? model.farby[0];
  const r = model.rozmery;
  const cm = (v: number) => `${(v / 10).toLocaleString('sk-SK')} cm`;
  const details: [string, string][] = [
    ['Tvar', model.tvarNazov.replace(/"/g, '')],
    ['Rozmery', `${cm(r.w)} × ${cm(r.d)} × ${cm(r.h)} (š × h × v)`],
    ['Sedák', `výška ${cm(r.seatH)}, hĺbka ${cm(r.seatD)}${r.seatW ? `, šírka ${cm(r.seatW)}` : ''}`],
  ];
  if (r.chaiseSeatD) details.push(['Ležadlo', `${r.chaiseW ? `šírka ${cm(r.chaiseW)}, ` : ''}hĺbka sedáku ${cm(r.chaiseSeatD)}`]);
  else if (model.tvar === 'lezadlo' || model.tvar === 'u') details.push(['Ležadlo', 'šírka odhad 95 cm (Bonami ju neuvádza)']);
  if (r.backH) details.push(['Operadlo', `${cm(r.backH)} nad sedákom`]);
  if (r.armW) details.push(['Opierky', `šírka ${cm(r.armW)}${r.armH ? `, výška ${cm(r.armH)}` : ''}`]);
  if (r.legH) details.push(['Nohy', cm(r.legH)]);
  details.push(['Materiál', model.material]);
  details.push(['Farba', `${colour.nazov} (${model.farby.length} ${model.farby.length < 5 ? 'farby' : 'farieb'})`]);
  const path = FAMILIES.find((f) => f.value === model.tvar)?.path ?? FAMILIES[0].path;
  return (
    <InfoCard
      name={`${model.rad} – ${model.material.toLowerCase()}`}
      preview={previewStyle({ color: colour.farba, look: 'latka' })}
      previewContent={
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d={path} fill="rgba(255,255,255,0.18)" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
        </svg>
      }
      links={model.obchod ? { vyrobca: model.znacka, vyrobcaUrl: model.obchod.url, detailUrl: colour.url } : { vyrobca: `${model.znacka} (Bonami)`, vyrobcaUrl: 'https://www.bonami.cz/', detailUrl: colour.url }}
      details={details}
      detailLabel={`Detail na ${model.obchod?.nazov ?? 'Bonami'}`}
    />
  );
}

/** hodnota „vlastný gauč“ vo výbere (prázdny reťazec PrimeReact zobrazí ako nevybrané) */
const OWN = 'vlastny';
const mm = (v: number) => `${v.toLocaleString('sk-SK')} mm`;

/** Gauč v obývačke: tvar (ležadlo vpravo / vľavo / rovný) a rozmery; 2D aj 3D sa prekreslia hneď. */
export const SofaPanel = memo(function SofaPanel({ building }: { building: Building }) {
  const sofa = useApp((s) => s.sofa);
  const setSofa = useApp((s) => s.setSofa);
  const resetSofa = useApp((s) => s.resetSofa);
  const open = useApp((s) => s.leftPanel === 'sofa');
  const setLeftPanel = useApp((s) => s.setLeftPanel);
  const clashes = useMemo(() => sofaClashes(building, sofa), [building, sofa]);
  const chaise = sofa.shape !== 'rovny';
  const L = SOFA_LIMITS;
  const isDefault = (Object.keys(SOFA_DEFAULT) as (keyof typeof SOFA_DEFAULT)[]).every((k) => sofa[k] === SOFA_DEFAULT[k]);
  // farby sú povrchy aktuálneho variantu – rovnaký stav ako v paneli Povrchy
  const variants = useApp((s) => s.variants);
  const variantId = useApp((s) => s.variantId);
  const setSurface = useApp((s) => s.setSurface);
  const variant = variants.find((v) => v.id === variantId) ?? variants[0];
  const model = sofaModel(sofa.model);
  const color = (id: SurfaceId, label: string, disabled = false) => {
    const def = surfaces.find((x) => x.id === id)!;
    // pri modeli z katalógu iba jeho farby, inak bežné látky (nie farby iných modelov)
    const all = optionsFor(def);
    const opts = id !== 'sofa' ? all : model ? all.filter((o) => model.farby.some((f) => f.id === o.value)) : all.filter((o) => !o.value.startsWith('bon-'));
    return (
      <label className={`sofa__row${disabled ? ' is-disabled' : ''}`}>
        <span className="sofa__label">{label}</span>
        <Dropdown
          value={variant.surfaces[id]}
          options={opts}
          disabled={disabled}
          onChange={(e) => setSurface(variant.id, id, e.value)}
          itemTemplate={swatch}
          valueTemplate={(o: Option | undefined) => swatch(o)}
          className="surf__dd"
          panelClassName="scene-panel"
          filter={opts.length > 8}
          filterBy="label"
          aria-label={label}
        />
      </label>
    );
  };

  // 1. tvar → 2. model: tvar vyplýva z modelu, pri vlastnom gauči z ležadla
  const family: SofaModelShape = model ? model.tvar : sofa.shape === 'rovny' ? 'rovny' : 'lezadlo';
  const familyModels = sofaModels.filter((m) => m.tvar === family);
  const pickFamily = (f: SofaModelShape) => {
    if (f === family) return;
    if (OWN_FAMILIES.includes(f)) {
      pickModel('');
      setSofa({ shape: f === 'rovny' ? 'rovny' : sofa.shape === 'rovny' ? 'lezadlo-vpravo' : sofa.shape });
    } else pickModel(sofaModels.find((m) => m.tvar === f)!.id);
  };

  const pickModel = (id: string) => {
    const m = sofaModel(id);
    setSofa({ model: id });
    const cur = variant.surfaces.sofa;
    if (m && !m.farby.some((f) => f.id === cur)) setSurface(variant.id, 'sofa', m.farby[0].id);
    if (!m && cur.startsWith('bon-')) setSurface(variant.id, 'sofa', presetVariants.find((v) => v.id === variant.id)?.surfaces.sofa ?? 'latka-olivova');
  };
  const modelOptions = [
    ...(OWN_FAMILIES.includes(family) ? [{ value: OWN, label: 'Vlastný – rozmery podľa výkresu' }] : []),
    ...familyModels.map((m) => ({ value: m.id, label: sofaModelLabel(m) })),
  ];

  const row = (label: string, value: number, min: number, max: number, onChange: (v: number) => void, disabled = false) => (
    <label className={`sofa__row${disabled ? ' is-disabled' : ''}`}>
      <span className="sofa__label">
        {label}
        <b>{mm(value)}</b>
      </span>
      <Slider value={value} min={min} max={max} step={10} disabled={disabled} onChange={(e) => onChange(e.value as number)} aria-label={label} />
    </label>
  );

  return (
    <aside className={`surf sofa${open ? '' : ' surf--closed'}`} aria-label="Gauč, stolík, podsedák a koberec">
      <button type="button" className="surf__toggle" onClick={() => setLeftPanel(open ? null : 'sofa')} aria-expanded={open}>
        <span className="pi pi-sliders-h" aria-hidden="true" /> Gauč a stolík
        <span className={`surf__chev pi ${open ? 'pi-chevron-up' : 'pi-chevron-down'}`} aria-hidden="true" />
      </button>
      {open && (
        <div className="sofa__body">
          <div className="sofa__section">
            <span className="sofa__caption">
              <span className="surf__tile-step">1</span> Tvar gauča
            </span>
            <SelectButton
              className="sofa__shapes"
              value={family}
              options={FAMILIES}
              optionValue="value"
              allowEmpty={false}
              onChange={(e) => e.value && pickFamily(e.value as SofaModelShape)}
              itemTemplate={(o: (typeof FAMILIES)[number]) => (
                <span className="sofa__shape">
                  <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
                    <path d={o.path} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
                  </svg>
                  {o.label}
                </span>
              )}
            />
          </div>
          <div className="sofa__section">
            <span className="sofa__caption">
              <span className="surf__tile-step">2</span> Model ({familyModels.length} z katalógu{OWN_FAMILIES.includes(family) ? ' + vlastný' : ''})
            </span>
            <Dropdown
              value={sofa.model || OWN}
              options={modelOptions}
              onChange={(e) => pickModel(e.value === OWN ? '' : (e.value as string))}
              className="surf__dd"
              panelClassName="scene-panel"
              filter
              filterBy="label"
              aria-label="Model gauča"
            />
            {model && <SofaModelCard model={model} colourId={variant.surfaces.sofa} />}
          </div>
          {model && (
            <div className="sofa__section">
              {color('sofa', `Farba – ${model.material.toLowerCase()} (variant ${variant.name})`)}
              {model.strana === 'obe' && (
                <SelectButton
                  className="sofa__shapes"
                  value={sofa.shape === 'rovny' ? 'lezadlo-vpravo' : sofa.shape}
                  options={SOFA_SHAPES.filter((x) => x.value !== 'rovny')}
                  optionValue="value"
                  allowEmpty={false}
                  onChange={(e) => e.value && setSofa({ shape: e.value as SofaShape })}
                  itemTemplate={(o: (typeof SOFA_SHAPES)[number]) => (
                    <span className="sofa__shape">
                      <ShapeIcon shape={o.value} />
                      {o.label}
                    </span>
                  )}
                />
              )}
              {(sofa.sofaDX !== 0 || sofa.sofaDY !== 0) && (
                <Button className="sofa__reset" label="Gauč na miesto z výkresu" icon="pi pi-replay" size="small" text onClick={() => setSofa({ sofaDX: 0, sofaDY: 0 })} />
              )}
            </div>
          )}
          {!model && (<>
          {chaise && <div className="sofa__section">
            <span className="sofa__caption">Strana ležadla</span>
            <SelectButton
              className="sofa__shapes"
              value={sofa.shape}
              options={SOFA_SHAPES.filter((x) => x.value !== 'rovny')}
              optionValue="value"
              allowEmpty={false}
              onChange={(e) => e.value && setSofa({ shape: e.value as SofaShape })}
              itemTemplate={(o: (typeof SOFA_SHAPES)[number]) => (
                <span className="sofa__shape">
                  <ShapeIcon shape={o.value} />
                  {o.label}
                </span>
              )}
            />
            <span className="sofa__hint">Strana ležadla pri sedení s pohľadom na TV.</span>
          </div>}
          <div className="sofa__section">
            {row('Dĺžka', sofa.length, chaise ? L.length.chaiseMin : L.length.min, L.length.max, (length) => setSofa({ length }))}
            {row('Hĺbka sedu', sofa.depth, L.depth.min, L.depth.max, (depth) => setSofa({ depth }))}
            {row('Dĺžka ležadla', sofa.chaise, Math.max(L.chaise.min, sofa.depth + 200), L.chaise.max, (c) => setSofa({ chaise: c }), !chaise)}
            {color('sofa', `Farba gauča (variant ${variant.name})`)}
            {(sofa.sofaDX !== 0 || sofa.sofaDY !== 0) && (
              <Button className="sofa__reset" label="Gauč na miesto z výkresu" icon="pi pi-replay" size="small" text onClick={() => setSofa({ sofaDX: 0, sofaDY: 0 })} />
            )}
          </div>
          </>)}
          <div className="sofa__section">
            <span className="sofa__caption">Konferenčný stolík</span>
            <SelectButton
              className="sofa__shapes"
              value={sofa.coffee}
              options={COFFEE_SHAPES}
              optionValue="value"
              optionLabel="label"
              allowEmpty={false}
              onChange={(e) => e.value && setSofa({ coffee: e.value as CoffeeShape })}
            />
            {(sofa.coffeeDX !== 0 || sofa.coffeeDY !== 0) && (
              <Button className="sofa__reset" label="Stolík na pôvodné miesto" icon="pi pi-replay" size="small" text onClick={() => setSofa({ coffeeDX: 0, coffeeDY: 0 })} />
            )}
          </div>
          <div className="sofa__section">
            <span className="sofa__caption">Podsedák</span>
            <SelectButton
              className="sofa__shapes"
              value={sofa.ottoman}
              options={OTTOMAN_SHAPES}
              optionValue="value"
              optionLabel="label"
              allowEmpty={false}
              onChange={(e) => e.value && setSofa({ ottoman: e.value as OttomanShape })}
            />
            {color('ottoman', 'Farba podsedáku', sofa.ottoman === 'ziadny')}
            {sofa.ottoman !== 'ziadny' && (sofa.ottomanDX !== 0 || sofa.ottomanDY !== 0) && (
              <Button className="sofa__reset" label="Podsedák na pôvodné miesto" icon="pi pi-replay" size="small" text onClick={() => setSofa({ ottomanDX: 0, ottomanDY: 0 })} />
            )}
            <span className="sofa__hint">Gauč, koberec, stolík aj podsedák presunieš ťahaním myšou priamo v obraze alebo v pôdoryse – každý zvlášť. Koberec v obraze najprv vyber kliknutím.</span>
          </div>
          <div className="sofa__section">
            <span className="sofa__caption">Koberec</span>
            <SelectButton
              className="sofa__shapes"
              value={sofa.rug}
              options={RUG_SHAPES}
              optionValue="value"
              optionLabel="label"
              allowEmpty={false}
              onChange={(e) => e.value && setSofa({ rug: e.value as RugShape })}
            />
            {row(sofa.rug === 'okruhly' ? 'Priemer' : 'Šírka (od gauča k TV)', sofa.rugW, L.rugW.min, L.rugW.max, (rugW) => setSofa({ rugW }), sofa.rug === 'ziadny')}
            {row('Dĺžka (pozdĺž gauča)', sofa.rugD, L.rugD.min, L.rugD.max, (rugD) => setSofa({ rugD }), sofa.rug === 'ziadny' || sofa.rug === 'okruhly')}
            {color('rug', 'Farba / dekor koberca', sofa.rug === 'ziadny')}
            {sofa.rug !== 'ziadny' && (sofa.rugDX !== 0 || sofa.rugDY !== 0) && (
              <Button className="sofa__reset" label="Koberec na pôvodné miesto" icon="pi pi-replay" size="small" text onClick={() => setSofa({ rugDX: 0, rugDY: 0 })} />
            )}
          </div>
          {clashes.length > 0 ? (
            <p className="sofa__warn" role="status">
              <span className="pi pi-exclamation-triangle" aria-hidden="true" /> Gauč alebo stolík zasahuje do: {clashes.join(', ')}
            </p>
          ) : (
            <p className="sofa__ok" role="status">
              <span className="pi pi-check" aria-hidden="true" /> Zmestí sa – severný koniec ostáva 400 mm od steny pod oknami.
            </p>
          )}
          <Button className="sofa__reset" label="Podľa výkresu" icon="pi pi-replay" size="small" text disabled={isDefault} onClick={resetSofa} />
        </div>
      )}
    </aside>
  );
});
