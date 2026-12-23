import { memo } from 'react';
import { SelectButton } from 'primereact/selectbutton';
import { Button } from 'primereact/button';
import { FitDropdown as Dropdown } from './FitDropdown';
import { ARLO_EXT, CHAIR_MODELS, DINING_DEFAULT, DINING_LIMITS, DINING_SIZES, tableLength, type ChairModel } from '../../data/building/zariadenie-nove';
import { surfaces, type SurfaceId } from '../../data/variants/varianty';
import { optionsFor, swatch, type Option } from './surfaceOptions';
import { useApp } from '../store/useApp';

/** Jedálenský kút: stôl Arlo (priemer, farba), stoličky (model Ironica / Norma / Krylbo, počet, farba); poloha ťahaním v 3D. */
const CHAIR_SURFACE: Record<ChairModel, SurfaceId> = { ironica: 'livChairs', norma: 'livChairsNorma', krylbo: 'livChairsKrylbo' };
export const DiningPanel = memo(function DiningPanel() {
  const dining = useApp((s) => s.dining);
  const setDining = useApp((s) => s.setDining);
  const resetDining = useApp((s) => s.resetDining);
  const open = useApp((s) => s.leftPanel === 'dining');
  const setLeftPanel = useApp((s) => s.setLeftPanel);
  const variants = useApp((s) => s.variants);
  const variantId = useApp((s) => s.variantId);
  const setSurface = useApp((s) => s.setSurface);
  const variant = variants.find((v) => v.id === variantId) ?? variants[0];
  const isDefault = (Object.keys(DINING_DEFAULT) as (keyof typeof DINING_DEFAULT)[]).every((k) => (k === 'out' ? dining.out.length === 0 : dining[k] === DINING_DEFAULT[k]));
  const allOut = dining.chairs > 0 && dining.out.length === dining.chairs;
  const toggleChair = (n: number) => setDining({ out: dining.out.includes(n) ? dining.out.filter((x) => x !== n) : [...dining.out, n] });
  const L = DINING_LIMITS.chairs;

  const color = (id: SurfaceId, label: string) => {
    const def = surfaces.find((x) => x.id === id)!;
    const opts = optionsFor(def);
    return (
      <label className="sofa__row">
        <span className="sofa__label">{label}</span>
        <Dropdown
          value={variant.surfaces[id]}
          options={opts}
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

  return (
    <aside className={`surf sofa${open ? '' : ' surf--closed'}`} aria-label="Stôl a stoličky">
      <button type="button" className="surf__toggle" onClick={() => setLeftPanel(open ? null : 'dining')} aria-expanded={open}>
        <span className="pi pi-table" aria-hidden="true" /> Stôl a stoličky
        <span className={`surf__chev pi ${open ? 'pi-chevron-up' : 'pi-chevron-down'}`} aria-hidden="true" />
      </button>
      {open && (
        <div className="sofa__body">
          <div className="sofa__section">
            <span className="sofa__caption">Stôl Arlo – priemer (cm)</span>
            <SelectButton
              className="sofa__shapes"
              value={dining.d}
              options={DINING_SIZES.map((d) => ({ value: d, label: String(d / 10) }))}
              optionValue="value"
              optionLabel="label"
              allowEmpty={false}
              onChange={(e) => e.value && setDining({ d: e.value as number })}
            />
            <SelectButton
              className="sofa__shapes"
              value={dining.ext}
              options={[
                { value: false, label: 'Zložený' },
                { value: true, label: `Rozložený +${ARLO_EXT[dining.d] / 10}` },
              ]}
              optionValue="value"
              optionLabel="label"
              allowEmpty={false}
              onChange={(e) => typeof e.value === 'boolean' && setDining({ ext: e.value })}
              aria-label="Rozloženie stola"
            />
            <div className="sofa__row dining__count">
              <span className="sofa__label">Otočenie</span>
              <span className="dining__stepper">
                <Button icon="pi pi-replay" text rounded size="small" aria-label="Otočiť doľava o 15°" onClick={() => setDining({ rot: dining.rot + 15 })} />
                <b aria-live="polite">{dining.rot}°</b>
                <Button icon="pi pi-refresh" text rounded size="small" aria-label="Otočiť doprava o 15°" onClick={() => setDining({ rot: dining.rot - 15 })} />
                <Button label="90°" text size="small" aria-label="Otočiť o 90°" onClick={() => setDining({ rot: dining.rot + 90 })} />
              </span>
            </div>
            <small className="sofa__hint">
              {dining.ext ? `Ovál ${tableLength(dining) / 10} × ${dining.d / 10} cm – polovice dosky sa rozídu, vložka v strede; nohy ostávajú.` : `Kruh Ø ${dining.d / 10} cm, rozkladací o ${ARLO_EXT[dining.d] / 10} cm.`}
            </small>
            {color('livTable', `Farba stola (variant ${variant.name})`)}
          </div>
          <div className="sofa__section">
            <span className="sofa__caption">Stoličky</span>
            <SelectButton
              className="sofa__shapes"
              value={dining.chair}
              options={CHAIR_MODELS}
              optionValue="value"
              optionLabel="label"
              allowEmpty={false}
              onChange={(e) => e.value && setDining({ chair: e.value as ChairModel })}
              aria-label="Model stoličiek"
            />
            <div className="sofa__row dining__count">
              <span className="sofa__label">Počet</span>
              <span className="dining__stepper">
                <Button icon="pi pi-minus" text rounded size="small" aria-label="Menej stoličiek" disabled={dining.chairs <= L.min} onClick={() => setDining({ chairs: dining.chairs - 1 })} />
                <b aria-live="polite">{dining.chairs}</b>
                <Button icon="pi pi-plus" text rounded size="small" aria-label="Viac stoličiek" disabled={dining.chairs >= L.max} onClick={() => setDining({ chairs: dining.chairs + 1 })} />
              </span>
            </div>
            {dining.chairs > 0 && (
              <SelectButton
                className="sofa__shapes"
                value={allOut ? 'out' : dining.out.length === 0 ? 'in' : null}
                options={[
                  { value: 'in', label: 'Zasunuté za stôl' },
                  { value: 'out', label: 'Vysunuté' },
                ]}
                optionValue="value"
                optionLabel="label"
                allowEmpty={false}
                onChange={(e) => e.value && setDining({ out: e.value === 'out' ? Array.from({ length: dining.chairs }, (_, i) => i + 1) : [] })}
                aria-label="Zasunúť alebo vysunúť všetky stoličky"
              />
            )}
            {dining.chairs > 0 && (
              <div className="sofa__row dining__pull">
                <span className="sofa__label">Jednotlivo</span>
                <span className="dining__chips" role="group" aria-label="Vysunúť alebo zasunúť stoličku">
                  {Array.from({ length: dining.chairs }, (_, i) => i + 1).map((n) => (
                    <button key={n} type="button" className={`surf__chip${dining.out.includes(n) ? ' is-active' : ''}`} aria-pressed={dining.out.includes(n)}
                            title={`Stolička ${n} – ${dining.out.includes(n) ? 'zasunúť' : 'vysunúť'}`} onClick={() => toggleChair(n)}>
                      {n}
                    </button>
                  ))}
                </span>
              </div>
            )}
            {color(CHAIR_SURFACE[dining.chair], `Farba – ${CHAIR_MODELS.find((m) => m.value === dining.chair)!.full}`)}
          </div>
          <span className="sofa__hint">Stôl so stoličkami presunieš ťahaním myšou priamo v obraze alebo v pôdoryse.</span>
          <Button className="sofa__reset" label="Pôvodné miesto, otočenie, zložený stôl a 4 stoličky" icon="pi pi-replay" size="small" text disabled={isDefault} onClick={resetDining} />
        </div>
      )}
    </aside>
  );
});
