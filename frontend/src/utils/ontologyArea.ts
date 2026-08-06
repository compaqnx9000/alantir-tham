/** Resolve ops `areas.id` from an ontology area object. */
export function ontologyAreaId(obj: {
  type?: string;
  props?: Record<string, any>;
  aliases?: { scheme: string; value: string }[] | null;
}): string | null {
  if (obj.type && obj.type !== 'area') return null;
  const fromProps = String(obj.props?.areaId || '').trim();
  if (fromProps) return fromProps;
  const alias = (obj.aliases || []).find((a) => a.scheme === 'area');
  const v = String(alias?.value || '').trim();
  return v || null;
}
