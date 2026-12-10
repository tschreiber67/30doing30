import { SAVE_VERSION, Simulation, type SimSnapshot } from '../sim/simulation';

/**
 * Save slots in localStorage. Takes a Storage-like object so tests can
 * pass an in-memory map instead of a browser.
 */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const PREFIX = 'dream-valley:save:';

export interface SaveSummary {
  slot: string;
  founderId: string;
  month: number;
  savedAt: string;
}

export function saveGame(store: KeyValueStore, sim: Simulation, slot = 'auto'): SaveSummary {
  const snapshot = sim.snapshot();
  const savedAt = new Date().toISOString();
  store.setItem(PREFIX + slot, JSON.stringify({ savedAt, snapshot }));
  return { slot, founderId: snapshot.config.founderId, month: snapshot.month, savedAt };
}

export function loadGame(store: KeyValueStore, slot = 'auto'): Simulation | null {
  const raw = store.getItem(PREFIX + slot);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { snapshot: SimSnapshot };
    if (parsed.snapshot?.version !== SAVE_VERSION) return null;
    return Simulation.restore(parsed.snapshot);
  } catch {
    return null;
  }
}

export function peekSave(store: KeyValueStore, slot = 'auto'): SaveSummary | null {
  const raw = store.getItem(PREFIX + slot);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { savedAt: string; snapshot: SimSnapshot };
    return { slot, founderId: parsed.snapshot.config.founderId, month: parsed.snapshot.month, savedAt: parsed.savedAt };
  } catch {
    return null;
  }
}

export function deleteSave(store: KeyValueStore, slot = 'auto'): void {
  store.removeItem(PREFIX + slot);
}

export class MemoryStore implements KeyValueStore {
  private map = new Map<string, string>();
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
}
