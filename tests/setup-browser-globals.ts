/**
 * Minimal browser globals for the Node test environment.
 *
 * A few modules under test read `navigator` and `sessionStorage` behind
 * `typeof ... === "undefined"` guards. Newer Node versions define both as
 * globals and older ones do not, so without this file the same test passes
 * or fails depending on the Node version. Defining them here, only when
 * missing, makes the suite behave the same on every supported version.
 */

class MemoryStorage implements Storage {
  private store = new Map<string, string>();

  get length(): number {
    return this.store.size;
  }
  clear(): void {
    this.store.clear();
  }
  getItem(key: string): string | null {
    return this.store.has(key) ? (this.store.get(key) as string) : null;
  }
  key(index: number): string | null {
    return Array.from(this.store.keys())[index] ?? null;
  }
  removeItem(key: string): void {
    this.store.delete(key);
  }
  setItem(key: string, value: string): void {
    this.store.set(key, String(value));
  }
  [name: string]: unknown;
}

function defineIfMissing(name: string, value: unknown): void {
  let usable = false;
  try {
    usable = (globalThis as Record<string, unknown>)[name] != null;
  } catch {
    usable = false;
  }
  if (usable) return;
  Object.defineProperty(globalThis, name, {
    value,
    writable: true,
    configurable: true,
  });
}

defineIfMissing("navigator", { userAgent: "node-test" });
defineIfMissing("sessionStorage", new MemoryStorage());
defineIfMissing("localStorage", new MemoryStorage());
