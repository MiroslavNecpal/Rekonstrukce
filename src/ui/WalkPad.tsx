import type { PointerEvent } from 'react';

/** tlačidlá chôdze pre dotykové displeje – posielajú rovnaké klávesy ako klávesnica */
const PAD: { code: string; icon: string; label: string; area: string }[] = [
  { code: 'KeyW', icon: 'pi-arrow-up', label: 'Krok dopredu', area: 'up' },
  { code: 'KeyQ', icon: 'pi-replay', label: 'Otočiť doľava', area: 'left' },
  { code: 'KeyE', icon: 'pi-refresh', label: 'Otočiť doprava', area: 'right' },
  { code: 'KeyS', icon: 'pi-arrow-down', label: 'Krok dozadu', area: 'down' },
];

const send = (type: 'keydown' | 'keyup', code: string) => window.dispatchEvent(new KeyboardEvent(type, { code }));

/** Ovládač chôdze v prechádzke (zobrazí sa na dotykových a úzkych obrazovkách). */
export function WalkPad() {
  const press = (code: string) => (e: PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    send('keydown', code);
  };
  const release = (code: string) => () => send('keyup', code);
  return (
    <div className="walkpad" role="group" aria-label="Chôdza">
      {PAD.map((b) => (
        <button
          key={b.code}
          type="button"
          className={`walkpad__btn walkpad__btn--${b.area}`}
          aria-label={b.label}
          title={b.label}
          onPointerDown={press(b.code)}
          onPointerUp={release(b.code)}
          onPointerCancel={release(b.code)}
          onContextMenu={(e) => e.preventDefault()}
        >
          <span className={`pi ${b.icon}`} aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}
