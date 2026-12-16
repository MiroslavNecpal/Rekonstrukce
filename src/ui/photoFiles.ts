/** Fotky súčasného stavu z podklady/fotky (mimo gitu) – iba lokálne. Verejný build ich nahrádza prázdnym zoznamom. */
export const photoFiles = import.meta.glob('/podklady/fotky/*.{jpg,jpeg,png,webp,JPG,JPEG,PNG}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;
