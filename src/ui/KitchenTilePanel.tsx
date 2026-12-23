import { memo } from 'react';
import { SelectButton } from 'primereact/selectbutton';
import { Slider } from 'primereact/slider';
import { Button } from 'primereact/button';
import { FitDropdown as Dropdown } from './FitDropdown';
import { KITCHEN_TILE_DEFAULT, KITCHEN_TILE_LIMITS, KITCHEN_TILE_MODES, kitchenTileArea, type KitchenTileMode } from '../../data/building/dlazba-kuchyna';
import { surfaces } from '../../data/variants/varianty';
import { optionsFor, swatch, type Option } from './surfaceOptions';
import { useApp } from '../store/useApp';

const mm = (v: number) => `${v.toLocaleString('sk-SK')} mm`;

/** Dlažba v kuchyni: rozsah (žiadna / pás do L pred linkou / obdĺžnik), dlaždica; rozmery aj ťahaním úchytov. */
export const KitchenTilePanel = memo(function KitchenTilePanel() {
  const t = useApp((s) => s.kitTile);
  const setT = useApp((s) => s.setKitTile);
  const reset = useApp((s) => s.resetKitTile);
  const open = useApp((s) => s.leftPanel === 'kitTile');
  const setLeftPanel = useApp((s) => s.setLeftPanel);
  const variants = useApp((s) => s.variants);
  const variantId = useApp((s) => s.variantId);
  const setSurface = useApp((s) => s.setSurface);
  const variant = variants.find((v) => v.id === variantId) ?? variants[0];
  const isDefault = (Object.keys(KITCHEN_TILE_DEFAULT) as (keyof typeof KITCHEN_TILE_DEFAULT)[]).every((k) => t[k] === KITCHEN_TILE_DEFAULT[k]);
  const def = surfaces.find((x) => x.id === 'kitFloor')!;
  const opts = optionsFor(def);

  return (
    <aside className={`surf sofa${open ? '' : ' surf--closed'}`} aria-label="Dlažba v kuchyni">
      <button type="button" className="surf__toggle" onClick={() => setLeftPanel(open ? null : 'kitTile')} aria-expanded={open}>
        <span className="pi pi-th-large" aria-hidden="true" /> Dlažba v kuchyni
        <span className={`surf__chev pi ${open ? 'pi-chevron-up' : 'pi-chevron-down'}`} aria-hidden="true" />
      </button>
      {open && (
        <div className="sofa__body">
          <div className="sofa__section">
            <span className="sofa__caption">Rozsah</span>
            <SelectButton
              className="sofa__shapes"
              value={t.mode}
              options={KITCHEN_TILE_MODES}
              optionValue="value"
              optionLabel="label"
              allowEmpty={false}
              onChange={(e) => e.value && setT({ mode: e.value as KitchenTileMode })}
            />
          </div>
          {t.mode === 'pas' && (
            <div className="sofa__section">
              <label className="sofa__row">
                <span className="sofa__label">
                  Šírka pred linkou<b>{mm(t.w)}</b>
                </span>
                <Slider value={t.w} min={KITCHEN_TILE_LIMITS.w.min} max={KITCHEN_TILE_LIMITS.w.max} step={10} onChange={(e) => setT({ w: e.value as number })} aria-label="Šírka pásu pred linkou" />
              </label>
            </div>
          )}
          {t.mode === 'obdlznik' && (
            <div className="sofa__section">
              <span className="sofa__label">
                Rozmery<b>{`${(t.x1 - t.x0).toLocaleString('sk-SK')} × ${(t.y1 - t.y0).toLocaleString('sk-SK')} mm`}</b>
              </span>
            </div>
          )}
          {t.mode !== 'ziadna' && (
            <>
              <div className="sofa__section">
                <label className="sofa__row">
                  <span className="sofa__label">
                    Zaoblenie rohov<b>{t.r ? `polomer ${mm(t.r)}` : 'ostré'}</b>
                  </span>
                  <Slider value={t.r} min={KITCHEN_TILE_LIMITS.r.min} max={KITCHEN_TILE_LIMITS.r.max} step={10} onChange={(e) => setT({ r: e.value as number })} aria-label="Polomer zaoblenia rohov dlažby" />
                </label>
                <span className="sofa__hint">Zaoblia sa voľné rohy dlažby smerom k parkete, rohy pri stene ostávajú pravouhlé.</span>
              </div>
              <span className="sofa__label">
                Plocha<b>{kitchenTileArea(t).toFixed(2).replace('.', ',')} m²</b>
              </span>
              <label className="sofa__row">
                <span className="sofa__label">Dlaždica (variant {variant.name})</span>
                <Dropdown
                  value={variant.surfaces.kitFloor}
                  options={opts}
                  onChange={(e) => setSurface(variant.id, 'kitFloor', e.value)}
                  itemTemplate={swatch}
                  valueTemplate={(o: Option | undefined) => swatch(o)}
                  className="surf__dd"
                  panelClassName="scene-panel"
                  filter={opts.length > 8}
                  filterBy="label"
                  aria-label="Dlaždica v kuchyni"
                />
              </label>
              <span className="sofa__hint">V pôdoryse zmeníš rozmery aj ťahaním fialových úchytov. Mimo dlažby ostáva parketa.</span>
            </>
          )}
          <Button className="sofa__reset" label="Bez dlažby" icon="pi pi-replay" size="small" text disabled={isDefault} onClick={reset} />
        </div>
      )}
    </aside>
  );
});
