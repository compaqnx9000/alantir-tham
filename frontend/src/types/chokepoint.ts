export interface ChokepointFeature {
  id: string;
  name: string;
  region: string;
  widthKm: number | null;
  annualTonnage: string;
  dailyTransits: number | null;
  oilFlowMbpd: number | null;
  globalOilPct: number | null;
  notes: string;
  status: string;
  congestion: string;
  riskFactors: string[];
  lat: number;
  lng: number;
}

export function dash(v?: string | number | null) {
  if (v === null || v === undefined) return '—';
  const s = String(v).trim();
  return s || '—';
}
