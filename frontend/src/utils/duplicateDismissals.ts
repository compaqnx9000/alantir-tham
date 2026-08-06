const STORAGE_KEY = 'sa_dup_dismissed_v1';

function pairKey(a: string, b: string) {
  return [String(a), String(b)].sort().join('|');
}

function readSet(): Set<string> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return new Set();
    return new Set(arr.map(String));
  } catch {
    return new Set();
  }
}

function writeSet(set: Set<string>) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...set]));
  } catch {
    // ignore quota / private mode
  }
}

/** Persist “not a duplicate” for an unordered object pair (browser-local). */
export function dismissDuplicatePair(objectId: string, otherId: string) {
  const set = readSet();
  set.add(pairKey(objectId, otherId));
  writeSet(set);
}

export function isDuplicateDismissed(objectId: string, otherId: string) {
  return readSet().has(pairKey(objectId, otherId));
}

export function filterDismissedDuplicates<T extends { id: string }>(
  objectId: string,
  rows: T[]
): T[] {
  if (!objectId || !rows.length) return rows;
  const set = readSet();
  return rows.filter((r) => !set.has(pairKey(objectId, r.id)));
}
