import type { Alert } from '@/types/alert';
import type { Task } from '@/api/tasks';

export type SlaBadgeState = 'ok' | 'soon' | 'overdue' | 'none' | 'acked';

/** Match backend defaultSlaResolveMinutes. */
export function defaultSlaResolveMinutes(severity: number): number {
  switch (Number(severity) || 3) {
    case 5:
      return 30;
    case 4:
      return 60;
    case 3:
      return 120;
    case 2:
      return 240;
    default:
      return 480;
  }
}

export function alertResolveDueAt(a: Alert): Date | null {
  if (a.status === 'resolved') return null;
  const mins =
    a.sla_resolve_minutes != null && Number.isFinite(Number(a.sla_resolve_minutes))
      ? Number(a.sla_resolve_minutes)
      : defaultSlaResolveMinutes(a.severity);
  const created = new Date(a.created_at).getTime();
  if (!Number.isFinite(created)) return null;
  return new Date(created + mins * 60_000);
}

export function slaStateFromDue(
  dueAt: string | Date | null | undefined,
  opts?: { done?: boolean }
): SlaBadgeState {
  if (opts?.done) return 'none';
  if (!dueAt) return 'none';
  const due = typeof dueAt === 'string' ? new Date(dueAt).getTime() : dueAt.getTime();
  if (!Number.isFinite(due)) return 'none';
  const now = Date.now();
  if (now > due) return 'overdue';
  if (due - now <= 30 * 60_000) return 'soon';
  return 'ok';
}

export function alertSlaState(a: Alert): SlaBadgeState {
  if (a.status === 'resolved') return 'none';
  if (a.status === 'ack') {
    const due = alertResolveDueAt(a);
    const st = slaStateFromDue(due);
    return st === 'ok' ? 'acked' : st;
  }
  return slaStateFromDue(alertResolveDueAt(a));
}

export function taskSlaState(task: Task): SlaBadgeState {
  if (task.slaState) return task.slaState;
  return slaStateFromDue(task.dueAt, {
    done: task.status === 'done' || task.status === 'cancelled',
  });
}

export function formatDueRemaining(dueAt: string | Date | null | undefined): string {
  if (!dueAt) return '';
  const due = typeof dueAt === 'string' ? new Date(dueAt).getTime() : dueAt.getTime();
  if (!Number.isFinite(due)) return '';
  const delta = due - Date.now();
  const abs = Math.abs(delta);
  const mins = Math.round(abs / 60_000);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.round(mins / 60);
  if (hrs < 48) return `${hrs}h`;
  return `${Math.round(hrs / 24)}d`;
}

/** Human label for COP badges — always starts with SLA so it won't look like status. */
export function formatSlaBadgeLabel(
  state: SlaBadgeState,
  dueAt: string | Date | null | undefined,
  t: (key: string, fallback?: string) => string
): string {
  if (state === 'none') return '';
  const rem = formatDueRemaining(dueAt);
  if (state === 'overdue') {
    return rem ? `${t('sla.overdue', 'SLA 逾时')} ${rem}` : t('sla.overdue', 'SLA 逾时');
  }
  if (state === 'soon') {
    return rem ? `${t('sla.soon', 'SLA 临近')} ${rem}` : t('sla.soon', 'SLA 临近');
  }
  if (state === 'acked') {
    return rem ? `${t('sla.acked', 'SLA 处置中')} ${rem}` : t('sla.acked', 'SLA 处置中');
  }
  return rem ? `${t('sla.ok', 'SLA 剩')} ${rem}` : t('sla.ok', 'SLA 剩');
}

