import { UHLY } from '../scene/domcekKamera';
import { useStahovanie, velkostText, zostava } from '../scene/fotky/stahovanie';

/** Prvé otvorenie: koľko má návrh a kedy sa zobrazí. Čísla sú zo skutočne stiahnutých dát. */
export function StahovanieNavrhu() {
  const stav = useStahovanie();
  if (stav.hotovo && stav.pripravene) return null;
  const { percent, sekundy } = zostava({ ...stav, hotovo: false });
  return (
    <div className="stahovanie" role="dialog" aria-label="Sťahovanie návrhu">
      <div className="stahovanie__karta">
        <div className="stahovanie__kruh">
          <span className="stahovanie__spinner" aria-hidden="true" />
          <b>{percent} %</b>
        </div>
        <h2>{stav.hotovo ? 'Pripravuje sa zobrazenie' : 'Sťahuje sa návrh bytu'}</h2>
        {stav.celkom > 0 ? (
          <>
            <p>
              Celý návrh má <b className="stahovanie__velkost">{velkostText(stav.celkom)}</b>. Chvíľu sa bude sťahovať, potom už bude všetko hneď.
            </p>
            <div className="stahovanie__pas" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label="Stiahnuté">
              <span style={{ width: `${percent}%` }} />
            </div>
            <p className="stahovanie__stav">
              <span>
                {velkostText(stav.stiahnute)} z {velkostText(stav.celkom)}
              </span>
              <span>{stav.hotovo ? `pripravené pohľady ${stav.pohlady} z ${UHLY}` : sekundy === null ? 'zostávajúci čas sa počíta…' : `zobrazí sa o ${cas(sekundy)}`}</span>
            </p>
          </>
        ) : (
          <p>Zisťuje sa veľkosť návrhu…</p>
        )}
      </div>
    </div>
  );
}

const cas = (s: number) => (s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`);
