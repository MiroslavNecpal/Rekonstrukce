import { memo, useMemo } from 'react';
import { Button } from 'primereact/button';
import { SelectButton } from 'primereact/selectbutton';
import { SHELF_DEFAULT, SHELF_GROUPS, SHELF_VARIANTS, shelfFixture, type ShelfVariant } from '../../data/building/regal';
import { SHELF_SHOP } from '../../data/catalog/predel-obchody';
import { useApp } from '../store/useApp';
import { FitDropdown as Dropdown } from './FitDropdown';

/** predel kuchyňa – obývačka (regál na kvety alebo iné riešenie): výber variantu (v byte je vždy jeden) a rastliny */
const SHELF_OPTION_GROUPS = SHELF_GROUPS.map((g) => ({ heading: g.label, items: SHELF_VARIANTS.filter((v) => v.family === g.value) }));

export function ShelfVariantPicker() {
  const shelf = useApp((s) => s.shelf);
  const setShelf = useApp((s) => s.setShelf);
  const current = SHELF_VARIANTS.find((v) => v.value === shelf.variant);
  const size = useMemo(() => {
    const ps = shelfFixture(shelf).parts;
    const span = (lo: number[], hi: number[]) => Math.round(Math.max(...hi) - Math.min(...lo));
    const ax = (lo: (p: (typeof ps)[number]) => number, len: (p: (typeof ps)[number]) => number) => span(ps.map(lo), ps.map((p) => lo(p) + len(p)));
    return `${ax((p) => p.x, (p) => p.w)} × ${ax((p) => p.y, (p) => p.d)} × ${ax((p) => p.z, (p) => p.h)} mm`;
  }, [shelf]);
  return (
    <div className="sofa__section">
      <span className="sofa__caption">Predel kuchyňa – obývačka</span>
      <Dropdown
        value={shelf.variant}
        options={SHELF_OPTION_GROUPS}
        optionGroupLabel="heading"
        optionGroupChildren="items"
        optionValue="value"
        optionLabel="label"
        onChange={(e) => setShelf({ variant: e.value as ShelfVariant })}
        itemTemplate={(o: (typeof SHELF_VARIANTS)[number]) => (
          <span className="sel__shelf-opt">
            {o.label}
            <small>{o.desc}</small>
          </span>
        )}
        optionGroupTemplate={(g: (typeof SHELF_OPTION_GROUPS)[number]) => <span className="sel__shelf-group">{g.heading}</span>}
        className="surf__dd"
        panelClassName="scene-panel"
        aria-label="Variant predelu medzi kuchyňou a obývačkou"
      />
      {current && (
        <small className="sofa__hint">
          {current.desc}. Rozmer {size}
          {current.family === 'regal' ? ' – pôdorys ako na výkrese.' : ' – návrh mimo výkresu, medzi koncom linky a TV skrinkou.'}
        </small>
      )}
      {SHELF_SHOP[shelf.variant] && (
        <div className="shelf-shop">
          <span className="sofa__caption">Kde kúpiť (najbližší hotový výrobok)</span>
          {SHELF_SHOP[shelf.variant]!.items.length > 0 && (
            <ul>
              {SHELF_SHOP[shelf.variant]!.items.map((it) => (
                <li key={it.url}>
                  <a href={it.url} target="_blank" rel="noopener noreferrer">
                    {it.name} <i className="pi pi-external-link" aria-hidden="true" />
                  </a>
                  <small>
                    {it.shop}
                    {it.price ? ` · ${it.price}` : ''}
                    {it.note ? ` – ${it.note}` : ''}
                  </small>
                </li>
              ))}
            </ul>
          )}
          {SHELF_SHOP[shelf.variant]!.tip && <small className="sofa__hint">{SHELF_SHOP[shelf.variant]!.tip}</small>}
        </div>
      )}
      <SelectButton
        className="sofa__shapes"
        value={shelf.plants}
        options={[
          { value: false, label: 'Bez rastlín' },
          { value: true, label: 'S rastlinami' },
        ]}
        optionValue="value"
        optionLabel="label"
        allowEmpty={false}
        onChange={(e) => typeof e.value === 'boolean' && setShelf({ plants: e.value })}
        aria-label="Rastliny pri predele"
      />
    </div>
  );
}

/** Predel medzi kuchyňou a obývačkou: iný regál alebo iné riešenie, s rastlinami alebo bez. */
export const ShelfPanel = memo(function ShelfPanel() {
  const open = useApp((s) => s.leftPanel === 'shelf');
  const setLeftPanel = useApp((s) => s.setLeftPanel);
  const shelf = useApp((s) => s.shelf);
  const setShelf = useApp((s) => s.setShelf);
  return (
    <aside className={`surf sofa${open ? '' : ' surf--closed'}`} aria-label="Predel kuchyne">
      <button type="button" className="surf__toggle" onClick={() => setLeftPanel(open ? null : 'shelf')} aria-expanded={open}>
        <span className="pi pi-server" aria-hidden="true" /> Predel kuchyne
        <span className={`surf__chev pi ${open ? 'pi-chevron-up' : 'pi-chevron-down'}`} aria-hidden="true" />
      </button>
      {open && (
        <div className="sofa__body">
          <ShelfVariantPicker />
          <Button className="sofa__reset" label="Podľa výkresu" icon="pi pi-replay" size="small" text disabled={shelf.variant === SHELF_DEFAULT.variant && shelf.plants === SHELF_DEFAULT.plants} onClick={() => setShelf(SHELF_DEFAULT)} />
        </div>
      )}
    </aside>
  );
});
