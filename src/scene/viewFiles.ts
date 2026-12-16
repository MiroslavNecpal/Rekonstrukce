/** Fotky výhľadu z okien (podklady/vyhlad, mimo gitu) – iba lokálne; verejný build ich nahrádza prázdnym zoznamom. */
export const viewFiles = import.meta.glob('/podklady/vyhlad/*.{jpg,jpeg,png,webp}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;
