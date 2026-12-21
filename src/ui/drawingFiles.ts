/** Výkresy z podklady/vykresy (mimo gitu) – iba lokálne. Verejný build ich nahrádza prázdnym zoznamom. */
const files = import.meta.glob('/podklady/vykresy/*.pdf', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

/** názov súboru → URL */
export const drawingFiles: Record<string, string> = Object.fromEntries(Object.entries(files).map(([k, v]) => [k.split('/').pop()!, v]));
