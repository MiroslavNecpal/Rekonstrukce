import { memo } from 'react';
import { SelectButton } from 'primereact/selectbutton';
import { Slider } from 'primereact/slider';
import { Button } from 'primereact/button';
import { InputSwitch } from 'primereact/inputswitch';
import { FitDropdown as Dropdown } from './FitDropdown';
import { CURTAIN_LIMITS, CURTAINS_DEFAULT, maxDrop } from '../../data/building/zaclony';
import { byt3kk } from '../../data/building/byt-3kk';
import { surfaces } from '../../data/variants/varianty';
import { optionsFor, swatch, type Option } from './surfaceOptions';
import { useApp } from '../store/useApp';

const MAX = maxDrop(byt3kk.ceilingHeight);
const STATES = [
  { value: false, label: 'Odtiahnuté' },
  { value: true, label: 'Zatiahnuté' },
];

/** Záclony v obývačke: zapnúť, dĺžka (výška od koľajnice), zatiahnuté / odtiahnuté a farba. */
export const CurtainsPanel = memo(function CurtainsPanel() {
  const c = useApp((s) => s.curtains);
  const setC = useApp((s) => s.setCurtains);
  const reset = useApp((s) => s.resetCurtains);
  const open = useApp((s) => s.leftPanel === 'curtains');
  const setLeftPanel = useApp((s) => s.setLeftPanel);
  const variants = useApp((s) => s.variants);
  const variantId = useApp((s) => s.variantId);
  const setSurface = useApp((s) => s.setSurface);
  const variant = variants.find((v) => v.id === variantId) ?? variants[0];
  const opts = optionsFor(surfaces.find((x) => x.id === 'curtain')!);
  const isDefault = c.on === CURTAINS_DEFAULT.on && c.drop === CURTAINS_DEFAULT.drop && c.closed === CURTAINS_DEFAULT.closed;

  return (
    <aside className={`surf sofa${open ? '' : ' surf--closed'}`} aria-label="Záclony">
      <button type="button" className="surf__toggle" onClick={() => setLeftPanel(open ? null : 'curtains')} aria-expanded={open}>
        <span className="pi pi-align-justify" aria-hidden="true" /> Záclony
        <span className={`surf__chev pi ${open ? 'pi-chevron-up' : 'pi-chevron-down'}`} aria-hidden="true" />
      </button>
      {open && (
        <div className="sofa__body">
          <label className="sofa__row curtains__on">
            <span className="sofa__label">Záclony v obývačke</span>
            <InputSwitch checked={c.on} onChange={(e) => setC({ on: !!e.value })} aria-label="Záclony v obývačke" />
          </label>
          <div className={`sofa__section${c.on ? '' : ' is-disabled'}`}>
            <SelectButton
              className="sofa__shapes"
              value={c.closed}
              options={STATES}
              optionValue="value"
              optionLabel="label"
              allowEmpty={false}
              disabled={!c.on}
              onChange={(e) => e.value !== null && e.value !== undefined && setC({ closed: e.value as boolean })}
            />
            <label className="sofa__row">
              <span className="sofa__label">
                Výška (dĺžka od koľajnice)<b>{`${c.drop.toLocaleString('sk-SK')} mm`}</b>
              </span>
              <Slider value={c.drop} min={CURTAIN_LIMITS.drop.min} max={MAX} step={10} disabled={!c.on} onChange={(e) => setC({ drop: e.value as number })} aria-label="Výška záclon" />
            </label>
            <span className="curtains__presets">
              <Button label="Po parapet" size="small" text disabled={!c.on} onClick={() => setC({ drop: MAX - 900 })} />
              <Button label="Po zem" size="small" text disabled={!c.on} onClick={() => setC({ drop: MAX })} />
            </span>
            <label className="sofa__row">
              <span className="sofa__label">Farba</span>
              <Dropdown
                value={variant.surfaces.curtain}
                options={opts}
                disabled={!c.on}
                onChange={(e) => setSurface(variant.id, 'curtain', e.value)}
                itemTemplate={swatch}
                valueTemplate={(o: Option | undefined) => swatch(o)}
                className="surf__dd"
                panelClassName="scene-panel"
                aria-label="Farba záclon"
              />
            </label>
          </div>
          <Button className="sofa__reset" label="Bez záclon" icon="pi pi-replay" size="small" text disabled={isDefault} onClick={reset} />
        </div>
      )}
    </aside>
  );
});
