export interface Progress { completed: string[]; attempts: Record<string, number> }

const KEY = "sliceguard.progress.v1";
const empty = (): Progress => ({ completed: [], attempts: {} });

function defaultStorage(): Storage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined; // blocked storage: progress just isn't kept
  }
}

export const PROGRESS_EVENT = "sliceguard-progress";

export function rawProgress(storage: Storage | undefined = defaultStorage()): string {
  try {
    return storage?.getItem(KEY) ?? "";
  } catch {
    return "";
  }
}

export function parseProgress(raw: string): Progress {
  try {
    if (!raw) return empty();
    const data = JSON.parse(raw);
    const completed = Array.isArray(data?.completed) ? data.completed.filter((x: unknown) => typeof x === "string") : [];
    const attempts: Record<string, number> = {};
    if (data?.attempts && typeof data.attempts === "object") {
      for (const [k, v] of Object.entries(data.attempts)) if (typeof v === "number" && Number.isFinite(v)) attempts[k] = v;
    }
    return { completed, attempts };
  } catch {
    return empty();
  }
}

export function loadProgress(storage: Storage | undefined = defaultStorage()): Progress {
  return parseProgress(rawProgress(storage));
}

export function saveProgress(p: Progress, storage: Storage | undefined = defaultStorage()): void {
  try {
    storage?.setItem(KEY, JSON.stringify(p));
    if (typeof window !== "undefined") window.dispatchEvent(new Event(PROGRESS_EVENT));
  } catch {
    /* quota or blocked storage: ignore */
  }
}
