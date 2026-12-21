import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Button } from 'primereact/button';
import { FitDropdown as Dropdown } from './FitDropdown';
import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy, type PDFPageProxy, type RenderTask } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { DRAWING_DOCS, GRID, docById, pageTitle, type DocId, type DrawingRef } from '../../data/building/vykresy';
import { useDrawings } from '../store/drawings';
import { drawingFiles } from './drawingFiles';

GlobalWorkerOptions.workerSrc = workerUrl;

/**
 * Prehliadač projektovej dokumentácie: PDF výkres vykreslený vektorovo (pdf.js), takže kóty ostanú
 * ostré aj pri priblížení. Otvorí sa na strane a výreze prvku (zvýraznený rámik), dá sa približovať
 * (Ctrl/⌘ + koliesko, tlačidlá), posúvať ťahaním a prepínať strany.
 */

const docs = new Map<string, Promise<PDFDocumentProxy>>();
const loadDoc = (url: string) => {
  if (!docs.has(url)) docs.set(url, getDocument({ url }).promise);
  return docs.get(url)!;
};

const MIN_ZOOM = 0.2;
const MAX_ZOOM = 8;
/** strop vykresľovaného plátna (px), aby prehliadač nezahodil kontext */
const MAX_CANVAS_PX = 36e6;

type Size = { w: number; h: number };

const refKey = (r: { doc: DocId; page: number; area?: number[] }) => `${r.doc}:${r.page}:${r.area?.join(',') ?? ''}`;

export default function DrawingViewer() {
  const open = useDrawings((s) => s.open);
  const related = useDrawings((s) => s.related);
  const show = useDrawings((s) => s.show);
  const close = useDrawings((s) => s.close);
  const [page, setPage] = useState<PDFPageProxy | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const scroller = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  /** posun po zmene zoomu (bod pod kurzorom / stred výrezu ostane na mieste) */
  const pendingScroll = useRef<{ x: number; y: number } | null>(null);

  const url = open ? drawingFiles[docById(open.doc).file] : undefined;
  const base: Size | null = useMemo(() => {
    if (!page) return null;
    const v = page.getViewport({ scale: 1 });
    return { w: v.width, h: v.height };
  }, [page]);

  // načítanie strany
  useEffect(() => {
    if (!open) return;
    if (!url) {
      setError(`Súbor ${docById(open.doc).file} chýba v podklady/vykresy/.`);
      return;
    }
    let alive = true;
    setError(null);
    loadDoc(url)
      .then((d) => d.getPage(open.page))
      .then((p) => alive && setPage(p))
      .catch((e: Error) => alive && setError(`Výkres sa nepodarilo otvoriť: ${e.message}`));
    return () => {
      alive = false;
    };
  }, [open, url]);

  /** zoom a posun tak, aby bol celý výrez (alebo strana) v okne */
  const fit = useCallback(
    (area: DrawingRef['area'] | undefined) => {
      const el = scroller.current;
      if (!el || !base) return;
      const [x0, y0, x1, y1] = area ? area.map((v, i) => v / (i % 2 ? GRID.h : GRID.w)) : [0, 0, 1, 1];
      const pad = area ? 0.92 : 0.98;
      const z = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, pad * Math.min(el.clientWidth / (base.w * (x1 - x0)), el.clientHeight / (base.h * (y1 - y0)))));
      setZoom(z);
      pendingScroll.current = { x: ((x0 + x1) / 2) * base.w * z - el.clientWidth / 2, y: ((y0 + y1) / 2) * base.h * z - el.clientHeight / 2 };
    },
    [base],
  );

  // po otvorení / zmene strany: priblížiť na výrez
  const fittedFor = useRef<string>('');
  useEffect(() => {
    if (!open || !base || !page || page.pageNumber !== open.page) return;
    const key = refKey(open);
    if (fittedFor.current === key) return;
    fittedFor.current = key;
    fit(open.area);
  }, [open, base, page, fit]);
  useEffect(() => {
    if (!open) fittedFor.current = '';
  }, [open]);

  // vykreslenie (pri zmene zoomu nanovo – ostré čiary)
  useEffect(() => {
    if (!page || !base || !canvas.current) return;
    const dpr = window.devicePixelRatio || 1;
    let scale = zoom * dpr;
    if (base.w * base.h * scale * scale > MAX_CANVAS_PX) scale = Math.sqrt(MAX_CANVAS_PX / (base.w * base.h));
    const vp = page.getViewport({ scale });
    const masks = (open && docById(open.doc).masks?.[page.pageNumber]) || [];
    const c = canvas.current;
    let task: RenderTask | null = null;
    const t = window.setTimeout(() => {
      const off = document.createElement('canvas');
      off.width = Math.floor(vp.width);
      off.height = Math.floor(vp.height);
      task = page.render({ canvas: off, viewport: vp });
      task.promise
        .then(() => {
          c.width = off.width;
          c.height = off.height;
          const ctx = c.getContext('2d')!;
          ctx.drawImage(off, 0, 0);
          // zakryté miesta (meno a kontakt autorky) – biela plocha priamo do vykresleného plátna
          ctx.fillStyle = '#fff';
          for (const [x0, y0, x1, y1] of masks) ctx.fillRect(x0 * c.width, y0 * c.height, (x1 - x0) * c.width, (y1 - y0) * c.height);
        })
        .catch(() => {});
    }, 60);
    return () => {
      window.clearTimeout(t);
      task?.cancel();
    };
  }, [page, base, zoom, open]);

  useLayoutEffect(() => {
    const el = scroller.current;
    const s = pendingScroll.current;
    if (!el || !s) return;
    el.scrollLeft = s.x;
    el.scrollTop = s.y;
    pendingScroll.current = null;
  });

  /** zoom okolo bodu (súradnice v okne prehliadača); bez bodu okolo stredu */
  const zoomTo = useCallback(
    (next: number, at?: { x: number; y: number }) => {
      const el = scroller.current;
      if (!el) return;
      const z = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, next));
      const r = el.getBoundingClientRect();
      const px = at ? at.x - r.left : el.clientWidth / 2;
      const py = at ? at.y - r.top : el.clientHeight / 2;
      setZoom((old) => {
        const k = z / old;
        pendingScroll.current = { x: (el.scrollLeft + px) * k - px, y: (el.scrollTop + py) * k - py };
        return z;
      });
    },
    [],
  );

  // Ctrl/⌘ + koliesko (aj gesto zväčšenia na touchpade) = zoom; React wheel je pasívny, preto natívne
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      setZoom((z) => {
        const next = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z * Math.exp(-e.deltaY * 0.0025)));
        const r = el.getBoundingClientRect();
        const px = e.clientX - r.left;
        const py = e.clientY - r.top;
        const k = next / z;
        pendingScroll.current = { x: (el.scrollLeft + px) * k - px, y: (el.scrollTop + py) * k - py };
        return next;
      });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [open]);

  // Esc = zavrieť, +/− = zoom
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        close();
      } else if (e.key === '+' || e.key === '=') zoomTo(zoom * 1.25);
      else if (e.key === '-') zoomTo(zoom / 1.25);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, close, zoom, zoomTo]);

  // posúvanie ťahaním
  const drag = useRef<{ x: number; y: number; l: number; t: number } | null>(null);
  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    const el = scroller.current!;
    drag.current = { x: e.clientX, y: e.clientY, l: el.scrollLeft, t: el.scrollTop };
    el.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const el = scroller.current!;
    el.scrollLeft = d.l - (e.clientX - d.x);
    el.scrollTop = d.t - (e.clientY - d.y);
  };
  const onPointerUp = () => {
    drag.current = null;
  };

  const pageOptions = useMemo(
    () =>
      DRAWING_DOCS.filter((d) => drawingFiles[d.file]).flatMap((d) =>
        Object.entries(d.pages).map(([n, label]) => ({ value: `${d.id}:${n}`, label: `${label}`, group: d.label })),
      ),
    [],
  );

  if (!open) return null;
  const doc = docById(open.doc);
  const area = open.area;
  const w = base ? base.w * zoom : 0;
  const h = base ? base.h * zoom : 0;
  const shown = page && page.pageNumber === open.page;

  return (
    <div className="drawing" role="dialog" aria-modal="true" aria-label={`Výkres: ${pageTitle(open)}`}>
      <header className="drawing__bar">
        <div className="drawing__title">
          <b>{pageTitle(open)}</b>
          <small>
            {doc.label} · strana {open.page}
            {area ? ` · ${open.label}` : ''}
          </small>
        </div>
        <Dropdown
          value={`${open.doc}:${open.page}`}
          options={pageOptions}
          onChange={(e) => {
            const [d, n] = String(e.value).split(':');
            show({ doc: d as DocId, page: Number(n), label: pageTitle({ doc: d as DocId, page: Number(n) }) }, related);
          }}
          className="drawing__pages"
          panelClassName="scene-panel"
          aria-label="Strana výkresu"
        />
        <span className="drawing__zoom">
          <Button icon="pi pi-minus" text rounded size="small" aria-label="Oddialiť" onClick={() => zoomTo(zoom / 1.25)} />
          <span className="drawing__pct" aria-live="polite">{Math.round(zoom * 100)} %</span>
          <Button icon="pi pi-plus" text rounded size="small" aria-label="Priblížiť" onClick={() => zoomTo(zoom * 1.25)} />
          <Button icon="pi pi-expand" text rounded size="small" aria-label="Celá strana" tooltip="Celá strana" tooltipOptions={{ position: 'bottom' }} onClick={() => fit(undefined)} />
          {area && <Button icon="pi pi-search-plus" text rounded size="small" aria-label="Späť na výrez" tooltip="Späť na výrez" tooltipOptions={{ position: 'bottom' }} onClick={() => fit(area)} />}
        </span>
        <Button icon="pi pi-times" rounded text aria-label="Zavrieť výkres" onClick={close} className="drawing__close" />
      </header>
      {related.length > 1 && (
        <nav className="drawing__related" aria-label="Výkresy k prvku">
          {related.map((r) => (
            <button key={refKey(r)} type="button" className={`drawing__chip${refKey(r) === refKey(open) ? ' is-active' : ''}`} onClick={() => show(r, related)}>
              {r.label}
              <small>str. {r.page}</small>
            </button>
          ))}
        </nav>
      )}
      <div
        ref={scroller}
        className="drawing__scroll"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        {error ? (
          <p className="drawing__msg">{error}</p>
        ) : !shown ? (
          <p className="drawing__msg">Načítavam výkres…</p>
        ) : (
          <div className="drawing__sheet" style={{ width: w, height: h }}>
            <canvas ref={canvas} style={{ width: w, height: h }} />
            {area && (
              <span
                className="drawing__area"
                style={{
                  left: (area[0] / GRID.w) * w,
                  top: (area[1] / GRID.h) * h,
                  width: ((area[2] - area[0]) / GRID.w) * w,
                  height: ((area[3] - area[1]) / GRID.h) * h,
                }}
                aria-hidden="true"
              />
            )}
          </div>
        )}
      </div>
      <footer className="drawing__hint">Ctrl/⌘ + koliesko alebo +/− = priblíženie · ťahanie = posun · Esc = zavrieť · rozmery overiť na stavbe</footer>
    </div>
  );
}
