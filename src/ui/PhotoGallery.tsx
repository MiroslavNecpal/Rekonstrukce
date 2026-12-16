import { useEffect, useMemo, useRef, useState } from 'react';
import { FitDropdown as Dropdown } from './FitDropdown';
import { InputText } from 'primereact/inputtext';
import { Button } from 'primereact/button';
import type { Building } from '../types/model';
import { useApp } from '../store/useApp';

/**
 * Fotky súčasného stavu. Súbory ležia v `podklady/fotky/` (mimo gitu) –
 * do repa sa nedostanú, appka ich len lokálne zobrazí.
 */
import { photoFiles as files } from './photoFiles';

type PhotoMeta = { roomId?: string; note?: string };
const STORAGE_KEY = 'rekonstrukcia.fotky.v1';

function loadMeta(): Record<string, PhotoMeta> {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
  } catch {
    return {};
  }
}

const UNASSIGNED = '__bez__';

/** Nahrá fotky na lokálny dev server (vite.config.ts → /api/fotky). */
async function uploadPhotos(list: File[], onProgress: (done: number) => void) {
  const result = { added: 0, duplicate: 0, failed: 0 };
  let done = 0;
  for (const f of list) {
    try {
      const r = await fetch('/api/fotky', { method: 'POST', body: f, headers: { 'X-File-Name': encodeURIComponent(f.name) } });
      const { status } = (await r.json()) as { status: string };
      if (status === 'added') result.added++;
      else if (status === 'duplicate') result.duplicate++;
      else result.failed++;
    } catch {
      result.failed++;
    }
    onProgress(++done);
  }
  return result;
}

const isImage = (f: File) => f.type.startsWith('image/') || /\.(heic|heif|jpe?g|png|webp)$/i.test(f.name);

function Uploader({ big }: { big?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const [state, setState] = useState<{ total: number; done: number } | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const handle = async (all: FileList | null) => {
    const list = Array.from(all ?? []).filter(isImage);
    if (list.length === 0) return;
    setMessage(null);
    setState({ total: list.length, done: 0 });
    const r = await uploadPhotos(list, (done) => setState({ total: list.length, done }));
    setState(null);
    const parts = [`Pridané: ${r.added}`];
    if (r.duplicate) parts.push(`duplicity preskočené: ${r.duplicate}`);
    if (r.failed) parts.push(`nepodarilo sa: ${r.failed}`);
    setMessage(parts.join(' · '));
    if (r.added > 0) setTimeout(() => window.location.reload(), 900);
  };

  return (
    <div
      className={`uploader${big ? ' uploader--big' : ''}${drag ? ' is-drag' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        setDrag(true);
      }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDrag(false);
        handle(e.dataTransfer.files);
      }}
    >
      <input ref={input} type="file" accept="image/*,.heic,.heif" multiple hidden onChange={(e) => handle(e.target.files)} />
      <Button
        label={state ? `Nahrávam ${state.done} / ${state.total}…` : 'Nahrať fotky'}
        icon={state ? 'pi pi-spin pi-spinner' : 'pi pi-upload'}
        disabled={!!state}
        onClick={() => input.current?.click()}
      />
      <span className="uploader__hint">{message ?? 'alebo sem fotky potiahni myšou · rovnaké fotky sa uložia len raz'}</span>
    </div>
  );
}

export function PhotoGallery({ building }: { building: Building }) {
  const walkTo = useApp((s) => s.walkTo);
  const setViewState = useApp((s) => s.setViewState);
  const [meta, setMeta] = useState<Record<string, PhotoMeta>>(loadMeta);
  const [filter, setFilter] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => localStorage.setItem(STORAGE_KEY, JSON.stringify(meta)), [meta]);

  // obsahovo rovnaké fotky majú rovnaký názov (hash) – zobrazí sa len raz
  const photos = useMemo(() => {
    const seen = new Set<string>();
    return Object.entries(files)
      .map(([path, url]) => ({ id: path.split('/').pop()!.replace(/\.\w+$/, '').toLowerCase(), url }))
      .filter((p) => (seen.has(p.id) ? false : (seen.add(p.id), true)))
      .sort((a, b) => a.id.localeCompare(b.id));
  }, []);

  const rooms = building.rooms.filter((r) => r.states.includes('current'));
  const roomOptions = [
    { label: 'Nezaradené', value: UNASSIGNED },
    ...rooms.map((r) => ({ label: `${r.number} ${r.name}`, value: r.id })),
    { label: 'Balkón', value: 'balkon' },
  ];
  const labelOf = (id?: string) => roomOptions.find((o) => o.value === (id ?? UNASSIGNED))?.label ?? 'Nezaradené';
  const count = (id: string) => photos.filter((p) => (meta[p.id]?.roomId ?? UNASSIGNED) === id).length;
  const shown = filter ? photos.filter((p) => (meta[p.id]?.roomId ?? UNASSIGNED) === filter) : photos;
  const current = open ? photos.find((p) => p.id === open) : undefined;
  const idx = current ? shown.findIndex((p) => p.id === current.id) : -1;

  const update = (id: string, patch: PhotoMeta) => setMeta((m) => ({ ...m, [id]: { ...m[id], ...patch } }));

  useEffect(() => {
    if (!current) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === 'INPUT') return;
      if (e.key === 'Escape') setOpen(null);
      if (e.key === 'ArrowRight' && idx < shown.length - 1) setOpen(shown[idx + 1].id);
      if (e.key === 'ArrowLeft' && idx > 0) setOpen(shown[idx - 1].id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [current, idx, shown]);

  if (photos.length === 0) {
    return (
      <div className="photos photos--empty">
        <h2>Fotky súčasného stavu</h2>
        <p>Zatiaľ tu nie sú žiadne fotky. Klikni na tlačidlo a vyber fotky z počítača (môžeš ich označiť naraz aj viac), alebo ich sem potiahni myšou.</p>
        <Uploader big />
        <p className="photos__muted">Fotky zostávajú len v tvojom počítači – nikam sa neodosielajú.</p>
      </div>
    );
  }

  return (
    <div className="photos">
      <Uploader />
      <nav className="photos__filters" aria-label="Filtrovať podľa miestnosti">
        <button className={filter === null ? 'is-active' : ''} onClick={() => setFilter(null)}>
          Všetky <span>{photos.length}</span>
        </button>
        {roomOptions.map((o) =>
          count(o.value) > 0 ? (
            <button key={o.value} className={filter === o.value ? 'is-active' : ''} onClick={() => setFilter(o.value)}>
              {o.label} <span>{count(o.value)}</span>
            </button>
          ) : null,
        )}
      </nav>

      <div className="photos__grid">
        {shown.map((p) => (
          <button key={p.id} className="photos__item" onClick={() => setOpen(p.id)}>
            <img src={p.url} alt={meta[p.id]?.note || labelOf(meta[p.id]?.roomId)} loading="lazy" />
            <span className="photos__caption">
              <strong>{labelOf(meta[p.id]?.roomId)}</strong>
              {meta[p.id]?.note && <em>{meta[p.id]?.note}</em>}
            </span>
          </button>
        ))}
      </div>

      {current && (
        <div className="lightbox" role="dialog" aria-modal="true" onClick={() => setOpen(null)}>
          <figure onClick={(e) => e.stopPropagation()}>
            <img src={current.url} alt="" />
            <figcaption>
              <Dropdown
                value={meta[current.id]?.roomId ?? UNASSIGNED}
                options={roomOptions}
                onChange={(e) => update(current.id, { roomId: e.value === UNASSIGNED ? undefined : e.value })}
                aria-label="Miestnosť"
              />
              <InputText
                value={meta[current.id]?.note ?? ''}
                placeholder="Poznámka (napr. radiátor 1050 × 400)"
                onChange={(e) => update(current.id, { note: e.target.value })}
              />
              <Button
                label="Ukázať v 3D"
                icon="pi pi-box"
                disabled={!rooms.some((r) => r.id === meta[current.id]?.roomId)}
                onClick={() => {
                  setViewState('current');
                  walkTo(meta[current.id]!.roomId!);
                }}
              />
              <span className="lightbox__nav">
                <Button icon="pi pi-chevron-left" text disabled={idx <= 0} onClick={() => setOpen(shown[idx - 1].id)} aria-label="Predošlá" />
                {idx + 1} / {shown.length}
                <Button icon="pi pi-chevron-right" text disabled={idx >= shown.length - 1} onClick={() => setOpen(shown[idx + 1].id)} aria-label="Ďalšia" />
                <Button icon="pi pi-times" text onClick={() => setOpen(null)} aria-label="Zavrieť" />
              </span>
            </figcaption>
          </figure>
        </div>
      )}
    </div>
  );
}
