export interface PortFeature {
  id: string;
  name: string;
  country: string;
  size: string;
  sizeName: string;
  type: string;
  typeName: string;
  depth: string;
  maxVessel: string;
  shelter: string;
  fuel: boolean;
  drydock: boolean;
  repair: string;
  lat: number;
  lng: number;
}

export function dash(v?: string | null) {
  const s = (v ?? '').trim();
  return s || '—';
}

export function yn(v: boolean) {
  return v ? 'Yes' : 'No';
}
