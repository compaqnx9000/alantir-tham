import type { Investigation, InvestigationActivity, InvestigationObject } from '@/api/investigations';
import type { Task } from '@/api/tasks';
import type { CoaPlan } from '@/api/coa';
import type { WatchHit } from '@/api/watchlists';
import type { Alert } from '@/types/alert';

export interface BriefingNearbyItem {
  id: string;
  name: string;
  type: string;
  distanceMeters: number;
  nearPinName: string;
  lat?: number | null;
  lng?: number | null;
}

export interface BriefingLabels {
  product: string;
  heading: string;
  generatedAt: string;
  caseSection: string;
  title: string;
  status: string;
  notes: string;
  aiSection: string;
  mapSection: string;
  mapMissing: string;
  mapNote: string;
  cameraLine: string;
  pinsSection: string;
  nearbySection: string;
  alertsSection: string;
  tasksSection: string;
  coaSection: string;
  watchHitsSection: string;
  activitySection: string;
  none: string;
  shareLink: string;
  openTasks: string;
  openAlerts: string;
  coaSelected: string;
  coaScoreLine: string;
}

export interface BriefingCameraSummary {
  lon: number;
  lat: number;
  heightKm: number;
}

export interface BriefingInput {
  investigation: Investigation;
  objects: InvestigationObject[];
  alerts: Alert[];
  tasks: Task[];
  nearby?: BriefingNearbyItem[];
  activity?: InvestigationActivity[];
  coaPlans?: CoaPlan[];
  watchHits?: WatchHit[];
  /** data:image/... COP snapshot for HTML/print. */
  mapImageDataUrl?: string | null;
  camera?: BriefingCameraSummary | null;
  aiNarrative?: string;
  shareUrl: string;
  operator?: string;
  generatedAt?: Date;
  typeLabel: (type: string | null | undefined) => string;
  taskStatusLabel: (status: string) => string;
  alertStatusLabel: (status: string) => string;
  coaStatusLabel?: (status: string) => string;
}

function esc(s: string) {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtTime(iso: string | Date) {
  try {
    const d = typeof iso === 'string' ? new Date(iso) : iso;
    return d.toISOString().replace('T', ' ').replace(/\.\d+Z$/, 'Z');
  } catch {
    return String(iso);
  }
}

function fmtDist(m: number) {
  if (!Number.isFinite(m)) return '—';
  if (m >= 1000) return `${(m / 1000).toFixed(1)} km`;
  return `${Math.round(m)} m`;
}

function fmtCamera(cam: BriefingCameraSummary) {
  return `${cam.lat.toFixed(4)}, ${cam.lon.toFixed(4)} · ${cam.heightKm.toFixed(0)} km`;
}

export function buildBriefingMarkdown(input: BriefingInput, labels: BriefingLabels): string {
  const at = input.generatedAt || new Date();
  const inv = input.investigation;
  const lines: string[] = [];

  lines.push(`# ${labels.heading}`);
  lines.push('');
  lines.push(`**${labels.product}**`);
  lines.push(`${labels.generatedAt}: ${fmtTime(at)}`);
  if (input.operator) lines.push(`Operator: ${input.operator}`);
  lines.push('');
  lines.push(`## ${labels.caseSection}`);
  lines.push(`- ${labels.title}: ${inv.title}`);
  lines.push(`- ${labels.status}: ${inv.status}`);
  lines.push(`- ID: ${inv.id}`);
  if (inv.notes?.trim()) {
    lines.push(`- ${labels.notes}: ${inv.notes.trim()}`);
  }
  lines.push('');

  lines.push(`## ${labels.mapSection}`);
  if (input.camera) {
    lines.push(`- ${labels.cameraLine}: ${fmtCamera(input.camera)}`);
  }
  if (input.mapImageDataUrl) {
    lines.push(`- ${labels.mapNote}`);
  } else {
    lines.push(`- ${labels.mapMissing}`);
  }
  lines.push('');

  if (input.aiNarrative?.trim()) {
    lines.push(`## ${labels.aiSection}`);
    lines.push(input.aiNarrative.trim());
    lines.push('');
  }

  lines.push(`## ${labels.pinsSection} (${input.objects.length})`);
  if (!input.objects.length) {
    lines.push(`- ${labels.none}`);
  } else {
    for (const o of input.objects) {
      const pos =
        o.lat != null && o.lng != null ? ` @ ${o.lat.toFixed(4)}, ${o.lng.toFixed(4)}` : '';
      const note = o.note?.trim() ? ` — ${o.note.trim()}` : '';
      lines.push(
        `- [${input.typeLabel(o.objectType)}] ${o.objectName || o.objectId.slice(0, 8)}${pos}${note}`
      );
    }
  }
  lines.push('');

  const nearby = input.nearby || [];
  lines.push(`## ${labels.nearbySection} (${nearby.length})`);
  if (!nearby.length) {
    lines.push(`- ${labels.none}`);
  } else {
    for (const n of nearby.slice(0, 40)) {
      const pos =
        n.lat != null && n.lng != null ? ` @ ${n.lat.toFixed(4)}, ${n.lng.toFixed(4)}` : '';
      lines.push(
        `- [${input.typeLabel(n.type)}] ${n.name || n.id.slice(0, 8)}${pos} · ${fmtDist(n.distanceMeters)} ← ${n.nearPinName}`
      );
    }
  }
  lines.push('');

  const openAlerts = input.alerts.filter((a) => a.status === 'new' || a.status === 'ack');
  lines.push(`## ${labels.alertsSection} (${openAlerts.length} ${labels.openAlerts})`);
  if (!openAlerts.length) {
    lines.push(`- ${labels.none}`);
  } else {
    for (const a of openAlerts.slice(0, 30)) {
      lines.push(
        `- [L${a.severity}] ${a.rule_name || '—'} · ${input.alertStatusLabel(a.status)} · ${fmtTime(a.created_at)}`
      );
      if (a.description?.trim()) lines.push(`  ${a.description.trim()}`);
    }
  }
  lines.push('');

  const openTasks = input.tasks.filter((t) => t.status === 'open' || t.status === 'in_progress');
  lines.push(`## ${labels.tasksSection} (${openTasks.length} ${labels.openTasks})`);
  if (!openTasks.length) {
    lines.push(`- ${labels.none}`);
  } else {
    for (const task of openTasks.slice(0, 40)) {
      lines.push(`- ${input.taskStatusLabel(task.status)} · ${task.title}`);
    }
  }
  lines.push('');

  const coaPlans = input.coaPlans || [];
  const coaPreferred = [
    ...coaPlans.filter((p) => p.status === 'selected' || p.status === 'executed'),
    ...coaPlans.filter((p) => p.status !== 'selected' && p.status !== 'executed'),
  ];
  lines.push(`## ${labels.coaSection} (${coaPlans.length})`);
  if (!coaPreferred.length) {
    lines.push(`- ${labels.none}`);
  } else {
    for (const p of coaPreferred.slice(0, 6)) {
      const st = input.coaStatusLabel?.(p.status) || p.status;
      const mark =
        p.status === 'selected' || p.status === 'executed' ? ` ★ ${labels.coaSelected}` : '';
      lines.push(`- [${st}] ${p.title}${mark}`);
      lines.push(
        `  ${labels.coaScoreLine}: R${p.score.risk}/C${p.score.cost}/T${p.score.time}/F${p.score.feasibility}${
          p.score.rationale ? ` — ${p.score.rationale}` : ''
        }`
      );
      if (p.summary?.trim()) lines.push(`  ${p.summary.trim().slice(0, 200)}`);
      if (p.resultNotes?.trim()) lines.push(`  Result: ${p.resultNotes.trim().slice(0, 200)}`);
    }
  }
  lines.push('');

  const watchHits = input.watchHits || [];
  lines.push(`## ${labels.watchHitsSection} (${watchHits.length})`);
  if (!watchHits.length) {
    lines.push(`- ${labels.none}`);
  } else {
    for (const h of watchHits.slice(0, 25)) {
      const tgt = h.targetName || h.targetId?.slice(0, 8) || '—';
      lines.push(
        `- [${h.targetType || '—'}] ${tgt} · ${fmtTime(h.createdAt)}${
          h.summary?.trim() ? ` — ${h.summary.trim().slice(0, 160)}` : ''
        }`
      );
    }
  }
  lines.push('');

  const activity = input.activity || [];
  lines.push(`## ${labels.activitySection} (${activity.length})`);
  if (!activity.length) {
    lines.push(`- ${labels.none}`);
  } else {
    for (const a of activity.slice(0, 40)) {
      const who = a.actorUsername || '—';
      const body = (a.body || '').trim().replace(/\s+/g, ' ').slice(0, 240);
      lines.push(`- [${a.kind}] ${who} · ${fmtTime(a.createdAt)}${body ? ` — ${body}` : ''}`);
    }
  }
  lines.push('');

  lines.push(`## ${labels.shareLink}`);
  lines.push(input.shareUrl);
  lines.push('');

  return lines.join('\n');
}

export function buildBriefingHtml(input: BriefingInput, labels: BriefingLabels): string {
  const md = buildBriefingMarkdown(input, labels);
  // Lightweight markdown→HTML for headings/lists/bold (enough for print/export).
  const body = md
    .split('\n')
    .map((line) => {
      if (line.startsWith('# ')) return `<h1>${esc(line.slice(2))}</h1>`;
      if (line.startsWith('## ')) return `<h2>${esc(line.slice(3))}</h2>`;
      if (line.startsWith('- ')) {
        const inner = esc(line.slice(2)).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
        return `<li>${inner}</li>`;
      }
      if (line.startsWith('  ')) return `<div class="indent">${esc(line.trim())}</div>`;
      if (!line.trim()) return '';
      const inner = esc(line).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
      return `<p>${inner}</p>`;
    })
    .join('\n')
    // wrap consecutive li
    .replace(/(<li>[\s\S]*?<\/li>\n?)+/g, (block) => `<ul>${block}</ul>`);

  const mapBlock = input.mapImageDataUrl
    ? `<figure class="map-shot"><img src="${input.mapImageDataUrl}" alt="${esc(labels.mapSection)}" /><figcaption>${esc(labels.mapSection)}${
        input.camera ? ` — ${esc(fmtCamera(input.camera))}` : ''
      }</figcaption></figure>`
    : '';

  // Insert COP shot after the case-section h2 when present.
  let htmlBody = body;
  if (mapBlock) {
    const caseH2 = `## ${labels.caseSection}`;
    // body already converted; find first </h2> after case heading text
    const needle = `<h2>${esc(labels.caseSection)}</h2>`;
    const idx = htmlBody.indexOf(needle);
    if (idx >= 0) {
      const at = idx + needle.length;
      htmlBody = htmlBody.slice(0, at) + mapBlock + htmlBody.slice(at);
    } else {
      void caseH2;
      htmlBody = mapBlock + htmlBody;
    }
  }

  return `<!DOCTYPE html>
<html lang="zh">
<head>
<meta charset="utf-8" />
<title>${esc(labels.heading)} — ${esc(input.investigation.title)}</title>
<style>
  body { font-family: "IBM Plex Sans", "Noto Sans SC", sans-serif; background: #0c0e12; color: #e8e2d2; margin: 0; padding: 2rem; line-height: 1.5; font-size: 13px; }
  h1 { font-size: 1.4rem; color: #d4a017; margin: 0 0 0.75rem; letter-spacing: 0.04em; }
  h2 { font-size: 0.95rem; color: #00ff9d; margin: 1.25rem 0 0.5rem; letter-spacing: 0.08em; text-transform: uppercase; border-bottom: 1px solid rgba(232,226,210,0.12); padding-bottom: 0.25rem; }
  ul { margin: 0.35rem 0; padding-left: 1.2rem; }
  li { margin: 0.2rem 0; }
  p { margin: 0.25rem 0; }
  .indent { margin: 0 0 0.35rem 1.2rem; color: #8b8790; font-size: 12px; }
  strong { color: #e8e2d2; }
  .map-shot { margin: 0.75rem 0 1rem; padding: 0; }
  .map-shot img { display: block; width: 100%; max-width: 960px; border: 1px solid rgba(232,226,210,0.18); border-radius: 4px; background: #000; }
  .map-shot figcaption { margin-top: 0.35rem; font-size: 11px; color: #8b8790; letter-spacing: 0.04em; }
  @media print {
    body { background: #fff; color: #111; padding: 1rem; }
    h1 { color: #8a6a00; }
    h2 { color: #0a7a4a; border-color: #ccc; }
    .indent { color: #444; }
    .map-shot figcaption { color: #444; }
    .map-shot img { max-width: 100%; break-inside: avoid; }
  }
</style>
</head>
<body>
${htmlBody}
</body>
</html>`;
}

export function briefingFilename(title: string, ext: 'md' | 'html' | 'jpg') {
  const slug = (title || 'briefing')
    .replace(/[^\w\u4e00-\u9fff\-]+/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 60);
  const day = new Date().toISOString().slice(0, 10);
  return `${slug}_${day}.${ext}`;
}

/** Compact JSON for LLM (keep tokens low). */
export function buildInvestigationAiContext(input: {
  investigation: Investigation;
  objects: InvestigationObject[];
  nearby: BriefingNearbyItem[];
  alerts: Alert[];
  tasks: Task[];
  activity?: InvestigationActivity[];
  coaPlans?: CoaPlan[];
  watchHits?: WatchHit[];
}) {
  const openAlerts = input.alerts
    .filter((a) => a.status === 'new' || a.status === 'ack')
    .slice(0, 20)
    .map((a) => ({
      severity: a.severity,
      status: a.status,
      rule: a.rule_name,
      description: (a.description || '').slice(0, 160),
      createdAt: a.created_at,
    }));
  const openTasks = input.tasks
    .filter((t) => t.status === 'open' || t.status === 'in_progress')
    .slice(0, 20)
    .map((t) => ({
      status: t.status,
      title: t.title,
      dueAt: t.dueAt || null,
    }));
  const activity = (input.activity || []).slice(0, 20).map((a) => ({
    kind: a.kind,
    who: a.actorUsername,
    body: (a.body || '').slice(0, 160),
    at: a.createdAt,
  }));
  const coa = (input.coaPlans || []).slice(0, 6).map((p) => ({
    title: p.title,
    status: p.status,
    source: p.source,
    score: p.score,
    summary: (p.summary || '').slice(0, 160),
    resultNotes: (p.resultNotes || '').slice(0, 120),
  }));
  const watchHits = (input.watchHits || []).slice(0, 15).map((h) => ({
    targetType: h.targetType,
    targetName: h.targetName,
    summary: (h.summary || '').slice(0, 140),
    at: h.createdAt,
  }));
  return {
    case: {
      id: input.investigation.id,
      title: input.investigation.title,
      status: input.investigation.status,
      notes: (input.investigation.notes || '').slice(0, 500),
    },
    pins: input.objects.slice(0, 24).map((o) => ({
      id: o.objectId,
      name: o.objectName,
      type: o.objectType,
      lat: o.lat,
      lng: o.lng,
      note: (o.note || '').slice(0, 120),
    })),
    nearby: input.nearby.slice(0, 24).map((n) => ({
      id: n.id,
      name: n.name,
      type: n.type,
      distanceMeters: Math.round(n.distanceMeters),
      nearPin: n.nearPinName,
    })),
    alerts: openAlerts,
    tasks: openTasks,
    coa,
    watchHits,
    activity,
  };
}
