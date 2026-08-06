export interface MilitaryBase {
  /** Stable ontology alias (scheme `milbase`). */
  id?: string;
  lat: number;
  lng: number;
  name: string;
  country?: string;
  branch?: string;
  operator?: string;
  facilityType?: string;
  source?: string;
}

/** Must match backend `militaryBaseAliasKey`. */
export function militaryBaseAliasKey(b: {
  name?: string;
  lat: number;
  lng: number;
}) {
  const name = String(b.name || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, ' ');
  return `${name}|${Number(b.lat).toFixed(4)}|${Number(b.lng).toFixed(4)}`.slice(0, 120);
}

export function dash(v?: string | null) {
  const s = (v ?? '').trim();
  return s || '—';
}
