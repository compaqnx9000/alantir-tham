import type { Investigation, InvestigationObject } from '@/api/investigations';
import type { Task } from '@/api/tasks';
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
  pinsSection: string;
  nearbySection: string;
  alertsSection: string;
  tasksSection: string;
  none: string;
  shareLink: string;
  openTasks: string;
  openAlerts: string;
}

export interface BriefingInput {
  investigation: Investigation;
  objects: InvestigationObject[];
  alerts: Alert[];
  tasks: Task[];
  nearby?: BriefingNearbyItem[];
  aiNarrative?: string;
  shareUrl: string;
  operator?: string;
  generatedAt?: Date;
  typeLabel: (type: string | null | undefined) => string;
  taskStatusLabel: (status: string) => string;
  alertStatusLabel: (status: string) => string;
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
  @media print {
    body { background: #fff; color: #111; padding: 1rem; }
    h1 { color: #8a6a00; }
    h2 { color: #0a7a4a; border-color: #ccc; }
    .indent { color: #444; }
  }
</style>
</head>
<body>
${body}
</body>
</html>`;
}

export function briefingFilename(title: string, ext: 'md' | 'html') {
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
  };
}
