import { useMemo, useState } from 'react';
import { FitDropdown as Dropdown } from './FitDropdown';
import { Button } from 'primereact/button';
import { SelectButton } from 'primereact/selectbutton';
import { SHELF_SHOP } from '../../data/catalog/predel-obchody';
import { SHELF_GROUPS, SHELF_ID, SHELF_VARIANTS, shelfFixture, type ShelfVariant } from '../../data/building/regal';
import { INHERIT, ONE_DECOR_FIXTURES, PART_DECOR_MATS, partDecorOptions, partKey, presetVariants, roomPaint, surfaces, variantA, type SurfaceId } from '../../data/variants/varianty';
import { paints } from '../../data/catalog/povrchy';
import { dimText, fixtureDims } from '../geometry/dims';
import { COMMON_BY_MAT, DOOR_SURFACES, electroRoom, isSofaGroup, surfacesFor } from '../geometry/selection';
import { useApp } from '../store/useApp';
import type { Building } from '../types/model';
import { decorOption, optionsFor, swatch, type Option } from './surfaceOptions';
import { DecorPicker } from './DecorPicker';
import { DecorRotate } from './DecorRotate';
import { decorUid, isDecorId } from '../geometry/decor';
import { useDecor } from '../store/decor';
import { KOMENTARE, useComments } from '../store/comments';
import { useDrawings } from '../store/drawings';
import { drawingsFor, type DrawingRef } from '../../data/building/vykresy';
import { drawingFiles } from './drawingFiles';

const hasDrawings = Object.keys(drawingFiles).length > 0;

/** odkazy na projektovú dokumentáciu: detail prvku na výkrese (iba lokálne – PDF sú mimo gitu) */
function DrawingLinks({ refs }: { refs: DrawingRef[] }) {
  const show = useDrawings((s) => s.show);
  if (!hasDrawings || !refs.length) return null;
  return (
    <div className="sofa__section sel__drawings">
      <span className="sofa__caption">Projektová dokumentácia</span>
      {refs.map((r, i) => (
        <Button key={`${r.page}-${r.label}`} size="small" icon="pi pi-file-pdf" outlined={i === 0} text={i > 0} onClick={() => show(r, refs)}>
          <span>{r.label}</span>
          <small>str. {r.page}</small>
        </Button>
      ))}
    </div>
  );
}

/** ikona vpravo hore: komentovať tento prvok (klik do 3D); číslo = počet jeho komentárov */
function ElementCommentButton({ id }: { id: string }) {
  const comments = useComments((s) => s.comments);
  const mode = useComments((s) => s.mode);
  const setMode = useComments((s) => s.setMode);
  const count = comments.filter((c) => c.target?.id === id).length;
  const label = mode ? 'Zrušiť komentovanie' : `Komentovať tento prvok${count ? ` (komentáre: ${count})` : ''}`;
  return (
    <span className="sel__comment">
      <Button icon={mode ? 'pi pi-times' : 'pi pi-comment'} text rounded size="small" aria-label={label} tooltip={mode ? 'Klikni na prvok v 3D…' : 'Komentovať'}
        tooltipOptions={{ position: 'bottom' }} aria-pressed={mode} onClick={() => setMode(!mode)} />
      {count > 0 && !mode && <span className="sel__comment-count" aria-hidden="true">{count}</span>}
    </span>
  );
}

/** predel kuchyňa – obývačka (regál na kvety alebo iné riešenie): výber variantu (v byte je vždy jeden) a rastliny */
const SHELF_OPTION_GROUPS = SHELF_GROUPS.map((g) => ({ heading: g.label, items: SHELF_VARIANTS.filter((v) => v.family === g.value) }));

function ShelfVariantPicker() {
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

/** vybraná stolička: vysunúť / zasunúť práve ju */
function ChairPullButton({ id }: { id: string }) {
  const dining = useApp((s) => s.dining);
  const setDining = useApp((s) => s.setDining);
  const n = Number(id.replace('n-stolicka-', ''));
  const out = dining.out.includes(n);
  return (
    <Button className="sofa__reset" label={out ? 'Zasunúť stoličku' : 'Vysunúť stoličku'} icon={out ? 'pi pi-arrow-down-left' : 'pi pi-arrow-up-right'} size="small" text
            onClick={() => setDining({ out: out ? dining.out.filter((x) => x !== n) : [...dining.out, n] })} />
  );
}

/**
 * Panel vybraného prvku: klik na nábytok, spotrebič alebo dvere v 3D ho otvorí v ľavom stĺpci
 * s voľbami, ktoré ten prvok menia (dekor, látka, úchytky, farba dverí…). Zmeny idú do aktuálneho
 * variantu – rovnaké ako v paneli Povrchy.
 */
export function SelectionPanel({ building, fotka = false }: { building: Building; /** nad realistickou fotkou: všetko okrem variantu regálu */ fotka?: boolean }) {
  const picking = useApp((s) => s.picking);
  const picked = useApp((s) => s.picked);
  const setPicking = useApp((s) => s.setPicking);
  const togglePicked = useApp((s) => s.togglePicked);
  const setPartDecor = useApp((s) => s.setPartDecor);
  const setElectroColor = useApp((s) => s.setElectroColor);
  const setSurface0 = useApp((s) => s.setSurface);
  const setRoomPaint = useApp((s) => s.setRoomPaint);
  const [decor, setDecor] = useState<string>('');
  const selected = useApp((s) => s.selected);
  const select = useApp((s) => s.select);
  const open = useApp((s) => s.leftPanel === 'selected');
  const setLeftPanel = useApp((s) => s.setLeftPanel);
  const variants = useApp((s) => s.variants);
  const variantId = useApp((s) => s.variantId);
  const setSurface = useApp((s) => s.setSurface);
  const variant = variants.find((v) => v.id === variantId) ?? variants[0];
  const labels = useMemo(() => fixtureDims(building, 'new'), [building]);
  if (!selected) return null;

  const fixture = selected.kind === 'fixture' ? building.fixtures?.find((f) => f.id === selected.id) : undefined;
  if (selected.kind === 'fixture' && !fixture) return null;
  const ids: SurfaceId[] = fixture ? surfacesFor(fixture) : selected.kind === 'door' ? DOOR_SURFACES : [];
  const electro = selected.kind === 'electro' ? building.electro?.find((e) => e.id === selected.id) : undefined;
  const title = fixture
    ? fixture.label
    : selected.kind === 'door'
      ? (building.openings.find((o) => o.id === selected.id)?.label ?? selected.label)
      : selected.kind === 'electro'
        ? `${selected.label}${electro?.z !== undefined ? ` · výška ${electro.z}` : ''}`
        : selected.kind === 'room' ? selected.label : '';
  const paintRoom = selected.kind === 'room' ? selected.id : null;
  const part = selected.kind === 'fixture' && selected.part ? labels.find((l) => l.id === selected.part) : undefined;
  const whole = fixture ? labels.find((l) => l.id === fixture.id) : undefined;
  const dims = part ?? whole;

  return (
    <aside className={`surf sel${open ? '' : ' surf--closed'}`} aria-label="Vybraný prvok">
      <button type="button" className="surf__toggle" onClick={() => setLeftPanel(open ? null : 'selected')} aria-expanded={open}>
        <span className="pi pi-check-square" aria-hidden="true" /> Vybraný prvok
        <span className={`surf__chev pi ${open ? 'pi-chevron-up' : 'pi-chevron-down'}`} aria-hidden="true" />
      </button>
      {open && (
        <div className="sofa__body">
          <div className="sel__head">
            <b>{title}</b>
            {part && part.name !== title && <span>{part.name}</span>}
            {dims && <small>{dimText(dims)}</small>}
            {dims?.model && <small>Model: {dims.model}</small>}
            <span className="sel__actions">
              {KOMENTARE && <ElementCommentButton id={selected.id} />}
              <Button icon="pi pi-times" text rounded size="small" aria-label="Zrušiť výber" onClick={() => select(null)} />
            </span>
          </div>
          {!fotka && fixture?.id === SHELF_ID && <ShelfVariantPicker />}
          {fixture && isDecorId(fixture.id) && (
            <div className="sofa__section">
              <DecorRotate uid={decorUid(fixture.id)} />
              <div className="sel__btns">
                <Button label="Odstrániť doplnok" icon="pi pi-trash" size="small" text severity="danger" onClick={() => { useDecor.getState().remove(decorUid(fixture.id)); select(null); }} />
              </div>
              <span className="sofa__hint">Presun: ťahaním myšou. Otočenie aj klávesom R (Shift+R opačne).</span>
            </div>
          )}
          {paintRoom && (() => {
            const rp = roomPaint(variant, paintRoom);
            const opts: Option[] = paints.map((p) => ({ value: p.id, label: p.nazov, color: p.farba, sub: '' }));
            return (
              <div className="sofa__section">
                {(['wall', 'ceiling'] as const).map((part) => (
                  <label key={part} className="sofa__row">
                    <span className="sofa__label">{part === 'wall' ? 'Farba stien' : 'Farba stropu'}</span>
                    <Dropdown value={rp[part]} options={opts} onChange={(e) => setRoomPaint(variant.id, paintRoom, part, e.value)} itemTemplate={swatch} valueTemplate={(o: Option | undefined) => swatch(o)} className="surf__dd" panelClassName="scene-panel" aria-label={part === 'wall' ? 'Farba stien miestnosti' : 'Farba stropu miestnosti'} />
                  </label>
                ))}
                <span className="sofa__hint">Platí pre celú miestnosť. Všetky miestnosti naraz: panel Povrchy → Steny a stropy.</span>
              </div>
            );
          })()}
          {electro && electro.kind !== 'outlet' && electro.kind !== 'light' && (() => {
            // farba iba pre tento prvok; spoločná farba variantu ostáva pre ostatné
            const def = surfaces.find((x) => x.id === 'switchFrame')!;
            const opts = optionsFor(def);
            const own = variant.electro?.[electro.id];
            const room = electroRoom(building, electro);
            const sameRoom = room ? (building.electro ?? []).filter((e) => e.kind !== 'outlet' && e.kind !== 'light' && electroRoom(building, e)?.id === room.id).map((e) => e.id) : [electro.id];
            const value = own ?? variant.surfaces.switchFrame;
            return (
              <div className="sofa__section">
                <label className="sofa__row">
                  <span className="sofa__label">Farba rámčeka – iba tento prvok</span>
                  <Dropdown value={value} options={opts} onChange={(e) => setElectroColor(variant.id, [electro.id], e.value)} itemTemplate={swatch} valueTemplate={(o: Option | undefined) => swatch(o)} className="surf__dd" panelClassName="scene-panel" filter filterBy="label" aria-label="Farba rámčeka tohto prvku" />
                </label>
                <span className="sofa__hint">{own ? 'Vlastná farba – ostatné vypínače a zásuvky sa nezmenia.' : 'Teraz má spoločnú farbu variantu. Zmena platí iba pre tento prvok.'}</span>
                <div className="sel__btns">
                  {room && sameRoom.length > 1 && (
                    <Button label={`Rovnako v miestnosti ${room.name} (${sameRoom.length})`} icon="pi pi-clone" size="small" outlined onClick={() => setElectroColor(variant.id, sameRoom, value)} />
                  )}
                  <Button label="Rovnako všade" icon="pi pi-globe" size="small" text onClick={() => { setSurface0(variant.id, 'switchFrame', value); setElectroColor(variant.id, Object.keys(variant.electro ?? {}), null); }} />
                  {own && <Button label="Vrátiť spoločnú farbu" icon="pi pi-replay" size="small" text onClick={() => setElectroColor(variant.id, [electro.id], null)} />}
                </div>
              </div>
            );
          })()}
          {ids.length ? (() => {
            // nový povrch kusu prepíše aj vlastný dekor jeho častí s tým istým materiálom
            // (inak by napr. oblý roh parapetu ostal vo vlastnom dekore a zmena by naň nedosiahla)
            const changeSurface = (id: SurfaceId, v: string) => {
              const def = surfaces.find((x) => x.id === id)!;
              setSurface(variant.id, id, v);
              if (!fixture) return;
              const mats = def.replaces ? [def.replaces] : Object.entries(COMMON_BY_MAT).filter(([, sid]) => sid === id).map(([m]) => m);
              const keys = fixture.parts.flatMap((q, i) => (mats.includes(q.mat) && variant.parts?.[partKey(fixture.id, i)] ? [partKey(fixture.id, i)] : []));
              if (keys.length) setPartDecor(variant.id, keys, null);
            };
            // prepojené povrchy jedného prvku (napr. sedací parapet: korpus + sedák) – akcie na jeden klik
            const linked = ids.filter((x) => surfaces.find((d) => d.id === x)!.kind === 'decor');
            const preset = presetVariants.find((p) => p.id === variant.id) ?? variantA;
            const original = (id: SurfaceId) => preset.surfaces[id] ?? INHERIT;
            /** hodnota povrchu `from` použiteľná pre povrch `to` (INHERIT sa rozbalí na zdedený dekor, ak treba) */
            const valueFor = (from: SurfaceId, to: SurfaceId): string | null => {
              const allowed = surfaces.find((d) => d.id === to)!.allowed();
              const raw = variant.surfaces[from];
              if (allowed.includes(raw)) return raw;
              const inh = surfaces.find((d) => d.id === from)!.inherit;
              const eff = raw === INHERIT && inh ? variant.surfaces[inh] : null;
              return eff && allowed.includes(eff) ? eff : null;
            };
            const unifyFrom = (from: SurfaceId) => linked.filter((to) => to !== from).forEach((to) => { const v = valueFor(from, to); if (v) changeSurface(to, v); });
            const canUnify = (from: SurfaceId) => linked.some((to) => to !== from && valueFor(from, to) !== null && valueFor(from, to) !== variant.surfaces[to]);
            const changed = linked.filter((id) => variant.surfaces[id] !== original(id));
            return (
            <div className="sofa__section">
              {ids.map((id) => {
                const def = surfaces.find((x) => x.id === id)!;
                const opts = optionsFor(def);
                const isLinked = linked.length > 1 && linked.includes(id);
                return (
                  <div key={id} className="sel__surface">
                  <label className="sofa__row">
                    <span className="sofa__label">{def.label}</span>
                    {def.kind === 'decor' ? (
                      <DecorPicker value={variant.surfaces[id]} options={opts} label={def.label} onChange={(v) => changeSurface(id, v)} />
                    ) : (
                    <Dropdown
                      value={variant.surfaces[id]}
                      options={opts}
                      onChange={(e) => changeSurface(id, e.value)}
                      itemTemplate={swatch}
                      valueTemplate={(o: Option | undefined) => swatch(o)}
                      className="surf__dd"
                      panelClassName="scene-panel"
                      filter={opts.length > 8}
                      filterBy="label"
                      aria-label={def.label}
                    />
                    )}
                  </label>
                  {(isLinked || variant.surfaces[id] !== original(id)) && (
                    <div className="sel__surf-actions">
                      {isLinked && (
                        <Button label="Tento dekor na celý prvok" icon="pi pi-clone" size="small" text disabled={!canUnify(id)} onClick={() => unifyFrom(id)} title="Rovnaký dekor dostanú aj ostatné časti tohto prvku" />
                      )}
                      {variant.surfaces[id] !== original(id) && (
                        <Button label="Pôvodný" icon="pi pi-replay" size="small" text onClick={() => changeSurface(id, original(id))} title="Vrátiť dekor podľa variantu / výkresu" />
                      )}
                    </div>
                  )}
                  </div>
                );
              })}
              {linked.length > 1 && changed.length > 1 && (
                <Button className="sofa__reset" label={`Celý prvok späť na pôvodné dekory (${changed.length})`} icon="pi pi-replay" size="small" text onClick={() => changed.forEach((id) => changeSurface(id, original(id)))} />
              )}
              <span className="sofa__hint">Mení sa vo variante {variant.name} – spoločné povrchy (napr. drevo nábytku) sa zmenia všade.</span>
            </div>
            );
          })() : (
            !electro && !paintRoom && !(fixture && isDecorId(fixture.id)) && <p className="sofa__hint">Tento prvok zatiaľ nemá voľby povrchu.</p>
          )}
          {fixture && !ONE_DECOR_FIXTURES.includes(fixture.id) && (() => {
            // diely s dekorom, ktoré sa dajú meniť (bez bieleho vnútra, skla a spotrebičov)
            const decorIdx = (idx: number[]) => idx.filter((i) => PART_DECOR_MATS.includes(fixture.parts[i]?.mat));
            const keysOf = (ids: string[]) => [...new Set(labels.filter((l) => ids.includes(l.id)).flatMap((l) => decorIdx(l.idx ?? [])))].map((i) => partKey(fixture.id, i));
            const allKeys = decorIdx(fixture.parts.map((_, i) => i)).map((i) => partKey(fixture.id, i));
            const custom = allKeys.filter((k) => variant.parts?.[k]).length;
            if (!allKeys.length) return null;
            const opts: Option[] = partDecorOptions().map(decorOption);
            const apply = (keys: string[]) => {
              if (!decor || !keys.length) return;
              setPartDecor(variant.id, keys, decor);
              setPicking(false);
            };
            return (
              <div className="sofa__section sel__parts">
                <span className="sofa__caption">Zmeniť dekor – celý prvok alebo vybrané časti</span>
                <DecorPicker value={decor} options={opts} label="Nový dekor" onChange={setDecor} />
                {!picking || !fotka ? (
                  <div className="sel__btns">
                    <Button label="Celý prvok" icon="pi pi-check" size="small" disabled={!decor} onClick={() => apply(allKeys)} />
                    {fotka && <Button label="Vybrať časti…" icon="pi pi-pencil" size="small" outlined onClick={() => setPicking(true)} />}
                  </div>
                ) : (
                  <>
                    <span className="sofa__hint">Klikajte na časti (dvierka, zásuvky, korpus…), ktoré chcete zmeniť – zvýraznia sa oranžovou. Potom potvrďte.</span>
                    <ul className="sel__picked">
                      {picked.map((id) => (
                        <li key={id}>
                          {labels.find((l) => l.id === id)?.name ?? id}
                          <Button icon="pi pi-times" text rounded size="small" aria-label="Odobrať časť" onClick={() => togglePicked(id)} />
                        </li>
                      ))}
                      {!picked.length && <li className="sel__empty">zatiaľ nič nevybrané</li>}
                    </ul>
                    <div className="sel__btns">
                      <Button label={`Potvrdiť (${picked.length})`} icon="pi pi-check" size="small" disabled={!decor || !picked.length} onClick={() => apply(keysOf(picked))} />
                      <Button label="Zrušiť" size="small" text onClick={() => setPicking(false)} />
                    </div>
                  </>
                )}
                {custom > 0 && (
                  <Button label={`Vrátiť spoločný dekor (${custom} ${custom === 1 ? 'diel' : 'dielov'})`} icon="pi pi-replay" size="small" text onClick={() => setPartDecor(variant.id, allKeys, null)} />
                )}
              </div>
            );
          })()}
          {fixture && /^n-stolicka-\d+$/.test(fixture.id) && <ChairPullButton id={fixture.id} />}
          {fixture && isSofaGroup(fixture.id) && (
            <Button className="sofa__reset" label="Upraviť rozmery" icon="pi pi-sliders-h" size="small" text onClick={() => setLeftPanel('sofa')} />
          )}
          {fotka && fixture?.id === SHELF_ID && (
            <Button className="sofa__reset" label="Iný regál (v pôdoryse)" icon="pi pi-map" size="small" text onClick={() => useApp.getState().setViewMode('2d')} />
          )}
          {/* projektová dokumentácia vždy na spodku panela */}
          <DrawingLinks refs={drawingsFor(selected)} />
        </div>
      )}
    </aside>
  );
}
