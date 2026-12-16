import { useState } from 'react';
import { Button } from 'primereact/button';
import { SelectButton } from 'primereact/selectbutton';
import { DECOR_GROUPS, DECOR_TYPES, decorType, type DecorGroup } from '../../data/catalog/doplnky';
import { useDecor } from '../store/decor';
import { useApp } from '../store/useApp';
import { DecorRotate } from './DecorRotate';

/**
 * Doplnky: izbové rastliny, vianočný stromček a veci na kuchynskú linku. Zapne sa pridávanie,
 * vyberie sa doplnok a klik v 3D ho položí (na podlahu, linku, policu…). Položené sa dajú
 * ťahať myšou v 3D (pohľad domček), otáčať a odstrániť.
 */
export function DecorPanel() {
  const open = useApp((s) => s.leftPanel === 'decor');
  const setLeftPanel = useApp((s) => s.setLeftPanel);
  const viewMode = useApp((s) => s.viewMode);
  const { items, placing, setPlacing, remove, clear } = useDecor();
  const [group, setGroup] = useState<DecorGroup>(() => decorType(placing ?? '')?.group ?? 'rastliny');
  const types = DECOR_TYPES.filter((t) => t.group === group);
  const in3d = viewMode === 'dollhouse' || viewMode === 'walk';

  return (
    <aside className={`surf sofa${open ? '' : ' surf--closed'}`} aria-label="Doplnky">
      <button type="button" className="surf__toggle" onClick={() => setLeftPanel(open ? null : 'decor')} aria-expanded={open}>
        <span className="pi pi-sparkles" aria-hidden="true" /> Doplnky
        {items.length > 0 && <span className="surf__badge">{items.length}</span>}
        <span className={`surf__chev pi ${open ? 'pi-chevron-up' : 'pi-chevron-down'}`} aria-hidden="true" />
      </button>
      {open && (
        <div className="sofa__body">
          <div className="sofa__section">
            <Button
              className="decor__mode"
              label={placing ? 'Pridávanie zapnuté – vypnúť' : 'Pridávať doplnky'}
              icon={placing ? 'pi pi-check' : 'pi pi-plus'}
              size="small"
              severity={placing ? 'success' : undefined}
              outlined={!placing}
              onClick={() => setPlacing(placing ? null : (types[0]?.id ?? DECOR_TYPES[0].id))}
              aria-pressed={!!placing}
            />
            <SelectButton
              className="sofa__shapes"
              value={group}
              options={DECOR_GROUPS}
              optionValue="value"
              optionLabel="label"
              allowEmpty={false}
              onChange={(e) => e.value && setGroup(e.value as DecorGroup)}
              aria-label="Druh doplnkov"
            />
            <div className="decor__grid" role="listbox" aria-label="Doplnok na pridanie">
              {types.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="option"
                  aria-selected={placing === t.id}
                  className={`decor__item${placing === t.id ? ' is-active' : ''}`}
                  onClick={() => setPlacing(t.id)}
                  title={`${t.label} – ${t.size}`}
                >
                  <span className="decor__icon" style={{ background: t.color }} aria-hidden="true" />
                  <span>
                    {t.label}
                    <small>{t.size}</small>
                  </span>
                </button>
              ))}
            </div>
            <span className="sofa__hint">
              {placing
                ? in3d
                  ? decorType(placing)?.mount === 'wall'
                    ? `Kliknite v 3D na stenu, kam zavesiť „${decorType(placing)?.label}“ – stred bude tam, kam kliknete. Esc pridávanie vypne.`
                    : `Kliknite v 3D na miesto, kam položiť „${decorType(placing)?.label}“ – podlaha, linka, polica, stôl. Esc pridávanie vypne.`
                  : decorType(placing)?.mount === 'wall'
                    ? 'Obraz sa vešia na stenu v 3D – prepnite na domček alebo prechádzku a kliknite na stenu.'
                    : 'Kliknite v pôdoryse na miesto (položí sa na podlahu) alebo prepnite na 3D a kliknite na linku, stôl či policu.'
                : 'Vyberte doplnok – zapne sa pridávanie. Položené doplnky presúvate myšou: v 3D (domček) ťahaním po podlahe, linke či stene, v pôdoryse ťahaním. Otáčate ich v zozname nižšie alebo po kliknutí na doplnok klávesom R (Shift+R opačne).'}
            </span>
          </div>
          {items.length > 0 && (
            <div className="sofa__section">
              <span className="sofa__caption">Pridané ({items.length})</span>
              <ul className="decor__list">
                {items.map((d, i) => (
                  <li key={d.uid}>
                    <span className="decor__icon decor__icon--sm" style={{ background: decorType(d.type)?.color }} aria-hidden="true" />
                    <span className="decor__name">
                      {i + 1}. {decorType(d.type)?.label}
                      <small>{d.z > 20 ? `vo výške ${d.z} mm` : 'na podlahe'}</small>
                    </span>
                    <Button icon="pi pi-trash" text rounded size="small" severity="danger" aria-label="Odstrániť" title="Odstrániť" onClick={() => remove(d.uid)} />
                    <DecorRotate uid={d.uid} compact />
                  </li>
                ))}
              </ul>
              <Button className="sofa__reset" label="Odstrániť všetky doplnky" icon="pi pi-trash" size="small" text severity="danger" onClick={clear} />
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
