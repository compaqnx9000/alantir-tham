import type { PortFeature } from '@/types/port';

type TFn = (key: string, fallback?: string) => string;

/** Normalize free-text enum for i18n lookup keys. */
export function portValueKey(raw: string): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[/\\]+/g, ' ')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

/** Avoid empty-string fallback swallowing zh pack in useI18n. */
function tryT(t: TFn, key: string): string | null {
  const hit = t(key, '\u0000');
  return hit && hit !== '\u0000' ? hit : null;
}

export function translatePortSize(t: TFn, port: Pick<PortFeature, 'size' | 'sizeName'>): string {
  const code = String(port.size || '').trim().toUpperCase();
  if (code) {
    const byCode = tryT(t, `port.sizeCode.${code}`);
    if (byCode) return byCode;
  }
  const name = String(port.sizeName || port.size || '').trim();
  if (!name) return '—';
  return tryT(t, `port.sizeName.${portValueKey(name)}`) || name;
}

export function translatePortType(t: TFn, port: Pick<PortFeature, 'type' | 'typeName'>): string {
  const code = String(port.type || '').trim().toUpperCase();
  if (code) {
    const byCode = tryT(t, `port.typeCode.${code}`);
    if (byCode) return byCode;
  }
  const name = String(port.typeName || port.type || '').trim();
  if (!name) return '—';
  return tryT(t, `port.typeName.${portValueKey(name)}`) || name;
}

export function translatePortShelter(t: TFn, shelter?: string | null): string {
  const raw = String(shelter || '').trim();
  if (!raw || raw === '—') return '—';
  return tryT(t, `port.shelterVal.${portValueKey(raw)}`) || raw;
}

export function translatePortRepair(t: TFn, repair?: string | null): string {
  const raw = String(repair || '').trim();
  if (!raw || raw === '—') return '—';
  return tryT(t, `port.repairVal.${portValueKey(raw)}`) || raw;
}

export function translateYesNo(t: TFn, v: boolean): string {
  return v ? t('common.yes', 'Yes') : t('common.no', 'No');
}

/** Translate a known port ontology prop value for Object Panel. */
export function translatePortPropValue(t: TFn, key: string, value: unknown): string {
  if (value == null || value === '') return '—';
  if (typeof value === 'boolean') {
    if (key === 'fuel' || key === 'drydock') return translateYesNo(t, value);
    return value ? t('common.yes', 'Yes') : t('common.no', 'No');
  }
  const s = String(value).trim();
  if (!s || s === '—') return '—';

  if (key === 'size' && /^[VSML]$/i.test(s)) {
    return tryT(t, `port.sizeCode.${s.toUpperCase()}`) || s;
  }
  if (key === 'size' || key === 'sizeName') {
    return tryT(t, `port.sizeName.${portValueKey(s)}`) || s;
  }
  if (key === 'type' && /^[A-Z]{2}$/i.test(s)) {
    return tryT(t, `port.typeCode.${s.toUpperCase()}`) || s;
  }
  if (key === 'type' || key === 'typeName') {
    return tryT(t, `port.typeName.${portValueKey(s)}`) || s;
  }
  if (key === 'shelter') return translatePortShelter(t, s);
  if (key === 'repair') return translatePortRepair(t, s);
  return s;
}
