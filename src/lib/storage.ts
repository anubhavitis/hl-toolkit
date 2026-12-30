// Storage can be blocked (private mode, in-app browsers); callers fall back to in-memory behaviour.
export function load<T>(key: string): T | undefined {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : undefined;
  } catch {
    return undefined;
  }
}

export function save(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

export function remove(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {}
}
