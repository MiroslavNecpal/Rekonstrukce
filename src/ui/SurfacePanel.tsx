import { memo, useState } from 'react';
import { FitDropdown as Dropdown } from './FitDropdown';
import { Button } from 'primereact/button';
import { paints } from '../../data/catalog/povrchy';
import { PAINT_ROOMS, roomPaint, surfaces, type SurfaceDef } from '../../data/variants/varianty';
import { byt3kk } from '../../data/building/byt-3kk';
import { useApp } from '../store/useApp';
import { optionsFor, swatch, type Option } from './surfaceOptions';
import { DecorPicker } from './DecorPicker';

const paintOptions: Option[] = paints.map((p) => ({ value: p.id, label: p.nazov, color: p.farba, sub: '' }));

/**
 * Výber v dvoch krokoch: typ (kolekcia obkladu a formát, alebo typ dekoru), potom farba / dekor z tohto typu.
 * Pri zmene typu ostane rovnaká farba, ak ju nový typ má; inak prvá v ponuke.
 */
function TilePicker({ value, options, label, onChange }: { value: string; options: Option[]; label: string; onChange: (v: string) => void }) {
  const current = options.find((o) => o.value === value);
  const types = [...new Set(options.map((o) => o.type!))];
  const type = current?.type ?? types[0];
  const colors = options.filter((o) => o.type === type).map((o) => ({ ...o, label: o.name! }));
  const typeOptions = types.map((t) => {
    const n = options.filter((o) => o.type === t);
    return { value: t, label: t, color: n[0].color, sub: `${n.length} ${n.length === 1 ? 'možnosť' : n.length < 5 ? 'možnosti' : 'možností'}` };
  });
  const pickType = (t: string) => {
    const base = (current?.name ?? '').replace(/ lesk$/, '').toLowerCase();
    const same = options.find((o) => o.type === t && o.name!.replace(/ lesk$/, '').toLowerCase() === base);
    onChange((same ?? options.find((o) => o.type === t)!).value);
  };
  return (
    <div className="surf__tile">
      <Dropdown
        value={type}
        options={typeOptions}
        onChange={(e) => pickType(e.value)}
        itemTemplate={(o: Option) => (
          <div className="surf__opt">
            <span className="surf__swatch" style={{ background: `linear-gradient(135deg, ${options.filter((x) => x.type === o.value).slice(0, 4).map((x) => x.color).join(', ')})` }} />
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
              Typ
              <small>{o?.label}</small>
            </span>
          </div>
        )}
        className="surf__dd"
        panelClassName="scene-panel"
        aria-label={`${label} – typ`}
      />
      <Dropdown
        value={value}
        options={colors}
        onChange={(e) => onChange(e.value)}
        itemTemplate={swatch}
        valueTemplate={(o: Option | undefined) => swatch(o)}
        className="surf__dd"
        panelClassName="scene-panel"
        filter={colors.length > 8}
        filterBy="label"
        aria-label={`${label} – farba`}
      />
    </div>
  );
}

/** Skupiny v paneli: obklady kúpeľne a WC, spoločné dekory, potom kusy nábytku po miestnostiach. */
const SECTIONS: { title: string; items: SurfaceDef[] }[] = (() => {
  const out: { title: string; items: SurfaceDef[] }[] = [];
  for (const s of surfaces) {
    const title = s.group ?? (s.kind === 'tile' ? 'Kúpeľňa a WC – obklady a dlažby' : 'Spoločné dekory a čalúnenie');
    const last = out[out.length - 1];
    if (last?.title === title) last.items.push(s);
    else {
      const existing = out.find((x) => x.title === title);
      if (existing) existing.items.push(s);
      else out.push({ title, items: [s] });
    }
  }
  return out;
})();
const PAINT_TITLE = 'Steny a stropy (maľba)';

/** Konfigurátor povrchov: varianty A/B/C…, výber obkladov a dekorov, porovnanie. */
export const SurfacePanel = memo(function SurfacePanel({ fotka = false }: { /** nad realistickou fotkou */ fotka?: boolean }) {
  const { variants, variantId, compareId, setVariant, setCompare, setSurface, setRoomPaint, addVariant, resetVariant } = useApp();
  const open = useApp((st) => st.leftPanel === 'surfaces');
  const setLeftPanel = useApp((st) => st.setLeftPanel);
  const setOpen = (o: boolean) => setLeftPanel(o ? 'surfaces' : null);
  // skupiny povrchov ako akordeón – na začiatku otvorená iba prvá
  const [openSections, setOpenSections] = useState<Set<string>>(() => new Set([SECTIONS[0]?.title]));
  const toggleSection = (t: string) =>
    setOpenSections((prev) => {
      const next = new Set(prev);
      if (next.has(t)) next.delete(t);
      else next.add(t);
      return next;
    });
  const variant = variants.find((v) => v.id === variantId) ?? variants[0];

  return (
    <aside className={`surf${open ? '' : ' surf--closed'}`} aria-label="Povrchy">
      <button type="button" className="surf__toggle" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className="pi pi-palette" /> Povrchy
        <span className={`surf__chev pi ${open ? 'pi-chevron-up' : 'pi-chevron-down'}`} aria-hidden="true" />
      </button>
      {open && (
        <div className="surf__body">
          <div className="surf__variants" role="tablist" aria-label="Variant">
            {variants.map((v) => (
              <button
                key={v.id}
                type="button"
                role="tab"
                aria-selected={v.id === variantId}
                className={`surf__chip${v.id === variantId ? ' is-active' : ''}`}
                onClick={() => setVariant(v.id)}
                title={v.name}
              >
                {v.id}
              </button>
            ))}
            <Button icon="pi pi-plus" text rounded onClick={addVariant} aria-label="Nový variant z aktuálneho" tooltip="Nový variant (kópia)" />
            <Button
              icon="pi pi-refresh"
              text
              rounded
              onClick={() => resetVariant(variantId)}
              aria-label="Obnoviť variant"
              tooltip={['A', 'B', 'C'].includes(variantId) ? 'Vrátiť pôvodné nastavenie' : 'Zmazať vlastný variant'}
            />
          </div>
          <div className="surf__name">{variant.name}</div>

          {SECTIONS.map((sec) => {
            const isOpen = openSections.has(sec.title);
            const chosen = sec.items.map((s) => optionsFor(s).find((o) => o.value === variant.surfaces[s.id]));
            return (
              <section key={sec.title} className={`surf__section${isOpen ? ' is-open' : ''}`}>
                <button type="button" className="surf__section-head" onClick={() => toggleSection(sec.title)} aria-expanded={isOpen}>
                  <span className="surf__section-title">{sec.title}</span>
                  {!isOpen && (
                    <span className="surf__section-dots" aria-hidden="true">
                      {chosen.slice(0, 6).map((o, k) => (
                        <span key={k} className="surf__dot" style={{ background: o?.color === 'transparent' ? '#ffffff' : o?.color }} />
                      ))}
                    </span>
                  )}
                  <span className="surf__section-count">{sec.items.length}</span>
                  <span className={`pi ${isOpen ? 'pi-chevron-up' : 'pi-chevron-down'}`} aria-hidden="true" />
                </button>
                {isOpen &&
                  sec.items.map((s) => {
                    const opts = optionsFor(s);
                    return (
                      <label key={s.id} className="surf__row">
                        <span className="surf__label">
                          {s.label}
                          {s.note && <em> – {s.note}</em>}
                        </span>
                        {s.kind === 'decor' ? (
                          <DecorPicker value={variant.surfaces[s.id]} options={opts} label={s.label} onChange={(v) => setSurface(variant.id, s.id, v)} />
                        ) : s.kind === 'tile' || s.kind === 'handle' ? (
                          <TilePicker value={variant.surfaces[s.id]} options={opts} label={s.label} onChange={(v) => setSurface(variant.id, s.id, v)} />
                        ) : (
                          <Dropdown
                            value={variant.surfaces[s.id]}
                            options={opts}
                            onChange={(e) => setSurface(variant.id, s.id, e.value)}
                            itemTemplate={swatch}
                            valueTemplate={(o: Option | undefined) => swatch(o)}
                            className="surf__dd"
                            panelClassName="scene-panel"
                            filter={opts.length > 8}
                            filterBy="label"
                            aria-label={s.label}
                          />
                        )}
                      </label>
                    );
                  })}
              </section>
            );
          })}

          <section className={`surf__section${openSections.has(PAINT_TITLE) ? ' is-open' : ''}`}>
            <button type="button" className="surf__section-head" onClick={() => toggleSection(PAINT_TITLE)} aria-expanded={openSections.has(PAINT_TITLE)}>
              <span className="surf__section-title">{PAINT_TITLE}</span>
              <span className="surf__section-count">{PAINT_ROOMS.length}</span>
              <span className={`pi ${openSections.has(PAINT_TITLE) ? 'pi-chevron-up' : 'pi-chevron-down'}`} aria-hidden="true" />
            </button>
          {openSections.has(PAINT_TITLE) && PAINT_ROOMS.map((roomId) => {
            const room = byt3kk.rooms.find((r) => r.id === roomId)!;
            const rp = roomPaint(variant, roomId);
            return (
              <div key={roomId} className="surf__row surf__row--sub surf__paint">
                <span className="surf__label">{room.name}</span>
                <div className="surf__paint-pair">
                  {(['wall', 'ceiling'] as const).map((part) => (
                    <Dropdown
                      key={part}
                      value={rp[part]}
                      options={paintOptions}
                      onChange={(e) => setRoomPaint(variant.id, roomId, part, e.value)}
                      itemTemplate={swatch}
                      valueTemplate={(o: Option | undefined) => (
                        <div className="surf__opt">
                          <span className="surf__swatch" style={{ background: o?.color }} />
                          <span>
                            {part === 'wall' ? 'Steny' : 'Strop'}
                            <small>{o?.label}</small>
                          </span>
                        </div>
                      )}
                      className="surf__dd"
                      panelClassName="scene-panel"
                      aria-label={`${room.name} – ${part === 'wall' ? 'steny' : 'strop'}`}
                    />
                  ))}
                </div>
              </div>
            );
          })}

          </section>

          {fotka && <label className="surf__row surf__compare">
            <span className="surf__label">Porovnať vedľa seba s</span>
            <Dropdown
              value={compareId}
              options={[
                { label: 'bez porovnania', value: null },
                ...variants.filter((v) => v.id !== variantId).map((v) => ({ label: v.name, value: v.id })),
              ]}
              onChange={(e) => {
                setCompare(e.value);
                // pri porovnaní panel uvoľní miesto pravému pohľadu
                if (e.value) setOpen(false);
              }}
              placeholder="bez porovnania"
              className="surf__dd"
              panelClassName="scene-panel"
            />
          </label>}
          <p className="surf__hint">Odtiene sú orientačné – pred objednávkou overiť vzorkou. Výber sa ukladá v tomto prehliadači.</p>
        </div>
      )}
    </aside>
  );
});
