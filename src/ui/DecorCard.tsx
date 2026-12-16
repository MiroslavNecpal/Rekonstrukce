import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import type { Option } from './surfaceOptions';
import { previewStyle } from './preview';
import type { DecorLinks } from '../../data/catalog/odkazy';

export type InfoCardProps = {
  /** názov (bez kódu na začiatku – kód je v štítku) */
  name: string;
  /** náhľad: štýl pozadia (vzorka dekoru, farba) a voliteľne kresba navrchu (pôdorys gauča…) */
  preview: CSSProperties;
  previewContent?: ReactNode;
  links?: DecorLinks;
  /** podrobnosti: [popis, hodnota] – formát, povrch, rozmery, materiál… */
  details?: [string, string][];
  /** text odkazu na detail (predvolene „Detail dekoru“) */
  detailLabel?: string;
};

/**
 * Karta s detailom – náhľad (klik ho zväčší), kód, názov, výrobca, podrobnosti a odkazy na výrobcu
 * (otvárajú sa v novej karte). Spoločná pre dekory, dlažby, obklady aj nábytok (gauč, stôl, stoličky).
 */
export function InfoCard({ name, preview, previewContent, links, details, detailLabel = 'Detail dekoru' }: InfoCardProps) {
  const [copied, setCopied] = useState(false);
  const [zoom, setZoom] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(t);
  }, [copied]);
  const l = links ?? {};
  const code = l.kod && l.kod !== name ? l.kod : null;
  // vyhľadanie konkrétneho výrobku (výrobca + kód + názov) – vždy, aj keď výrobca nemá stránku detailu
  const query = [l.vyrobca, l.kod, name.replace(/^(Dekor|Maľba) · /, '')].filter(Boolean).join(' ');
  const search = `https://www.google.com/search?q=${encodeURIComponent(query)}`;
  const copyText = [code, name, l.vyrobca ? `(${l.vyrobca})` : null].filter(Boolean).join(' ');
  return (
    <div className={`decor-card${zoom ? ' is-zoomed' : ''}`}>
      <button
        type="button"
        className="decor-card__preview"
        style={preview}
        onClick={() => setZoom((z) => !z)}
        aria-pressed={zoom}
        aria-label={`${zoom ? 'Zmenšiť' : 'Zväčšiť'} náhľad: ${name}`}
        title={zoom ? 'Zmenšiť náhľad' : 'Zväčšiť náhľad'}
      >
        {previewContent}
        <span className={`decor-card__zoom pi ${zoom ? 'pi-search-minus' : 'pi-search-plus'}`} aria-hidden="true" />
      </button>
      <div className="decor-card__body">
        <div className="decor-card__head">
          {code && <span className="decor-card__code">{code}</span>}
          <span className="decor-card__name">{name}</span>
          {/* kód, názov a výrobca do schránky – napr. na objednávku či do e-mailu */}
          <button
            type="button"
            className="decor-card__copy"
            title={copied ? 'Skopírované' : `Kopírovať: ${copyText}`}
            aria-label="Kopírovať kód a názov"
            onClick={() => void navigator.clipboard?.writeText(copyText).then(() => setCopied(true))}
          >
            <span className={`pi ${copied ? 'pi-check' : 'pi-copy'}`} aria-hidden="true" />
          </button>
        </div>
        {l.vyrobca && <span className="decor-card__maker">{l.vyrobca}</span>}
        {details && details.length > 0 && (
          <dl className="decor-card__details">
            {details.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        )}
        {l.poznamka && <small className="decor-card__note">{l.poznamka}</small>}
        <span className="decor-card__links">
          {l.detailUrl ? (
            // máme odkaz priamo na výrobok – stačí ten
            <a href={l.detailUrl} target="_blank" rel="noopener noreferrer">
              {detailLabel} <span className="pi pi-external-link" aria-hidden="true" />
            </a>
          ) : (
            <>
              <a href={search} target="_blank" rel="noopener noreferrer" title={`Google: ${query}`}>
                Hľadať <span className="pi pi-search" aria-hidden="true" />
              </a>
              {l.vyrobcaUrl && (
                <a href={l.vyrobcaUrl} target="_blank" rel="noopener noreferrer">
                  Stránka výrobcu <span className="pi pi-external-link" aria-hidden="true" />
                </a>
              )}
            </>
          )}
        </span>
      </div>
    </div>
  );
}

/** Karta vybraného povrchu – vždy pod výberom (dekor, farba, dlažba, obklad, látka). */
export function DecorCard({ option }: { option: Option | undefined }) {
  if (!option || option.color === 'transparent') return null;
  const full = option.name ?? option.label;
  const kod = option.links?.kod;
  // kód je v štítku – z názvu ho neopakovať („K5981 Cashmere“ → „Cashmere“)
  const name = kod && full.startsWith(kod + ' ') ? full.slice(kod.length + 1) : full;
  return <InfoCard name={name} preview={previewStyle(option)} links={option.links} details={option.details} detailLabel={option.look === 'dlazba' ? 'Detail dlaždice' : /^(arlo|ironica|norma|krylbo|bon)-/.test(option.value) ? 'Detail výrobku' : undefined} />;
}
