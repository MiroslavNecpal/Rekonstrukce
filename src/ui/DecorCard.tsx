import { useEffect, useState } from 'react';
import type { Option } from './surfaceOptions';
import { previewStyle } from './preview';

/**
 * Karta vybraného povrchu – vždy pod výberom: veľký náhľad, kód dekoru, výrobca
 * a odkazy na stránku výrobcu a detail dekoru (otvárajú sa v novej karte).
 */
export function DecorCard({ option }: { option: Option | undefined }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(t);
  }, [copied]);
  if (!option || option.color === 'transparent') return null;
  const l = option.links ?? {};
  const full = option.name ?? option.label;
  // kód je v štítku – z názvu ho neopakovať („K5981 Cashmere“ → „Cashmere“)
  const name = l.kod && full.startsWith(l.kod + ' ') ? full.slice(l.kod.length + 1) : full;
  // vyhľadanie konkrétneho dekoru (výrobca + kód + názov) – vždy, aj keď výrobca nemá stránku detailu
  const query = [l.vyrobca, l.kod, name.replace(/^(Dekor|Maľba) · /, '')].filter(Boolean).join(' ');
  const search = `https://www.google.com/search?q=${encodeURIComponent(query)}`;
  return (
    <div className="decor-card">
      <span className="decor-card__preview" style={previewStyle(option)} role="img" aria-label={`Náhľad: ${full}`} />
      <div className="decor-card__body">
        <div className="decor-card__head">
          {l.kod && l.kod !== name && <span className="decor-card__code">{l.kod}</span>}
          <span className="decor-card__name">{name}</span>
          {/* kód, názov a výrobca do schránky – napr. na objednávku či do e-mailu */}
          <button
            type="button"
            className="decor-card__copy"
            title={copied ? 'Skopírované' : `Kopírovať: ${[l.kod !== name ? l.kod : null, name, l.vyrobca].filter(Boolean).join(' ')}`}
            aria-label="Kopírovať kód a názov dekoru"
            onClick={() => {
              const text = [l.kod !== name ? l.kod : null, name, l.vyrobca ? `(${l.vyrobca})` : null].filter(Boolean).join(' ');
              void navigator.clipboard?.writeText(text).then(() => setCopied(true));
            }}
          >
            <span className={`pi ${copied ? 'pi-check' : 'pi-copy'}`} aria-hidden="true" />
          </button>
        </div>
        {l.vyrobca && <span className="decor-card__maker">{l.vyrobca}</span>}
        {l.poznamka && <small className="decor-card__note">{l.poznamka}</small>}
        {(
          <span className="decor-card__links">
            {l.detailUrl ? (
              // máme odkaz priamo na dekor – stačí ten
              <a href={l.detailUrl} target="_blank" rel="noopener noreferrer">
                Detail dekoru <span className="pi pi-external-link" aria-hidden="true" />
              </a>
            ) : (
              <>
                <a href={search} target="_blank" rel="noopener noreferrer" title={`Google: ${query}`}>
                  Hľadať dekor <span className="pi pi-search" aria-hidden="true" />
                </a>
                {l.vyrobcaUrl && (
                  <a href={l.vyrobcaUrl} target="_blank" rel="noopener noreferrer">
                    Stránka výrobcu <span className="pi pi-external-link" aria-hidden="true" />
                  </a>
                )}
              </>
            )}
          </span>
        )}
      </div>
    </div>
  );
}
