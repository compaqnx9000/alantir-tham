export type PipelineKind = 'oil' | 'gas' | string;

export interface PipelineFeature {
  id: string;
  name: string;
  type: PipelineKind;
  status: string;
  capacity: string;
  length: string;
  operator: string;
  countries: string[];
  points: number[][];
}

export function dash(v?: string | null) {
  const s = (v ?? '').trim();
  return s || '—';
}

export const PIPELINE_COLORS = {
  oil: '#c85e32',
  gas: '#2e97b7',
  selected: '#00ff9d',
} as const;
