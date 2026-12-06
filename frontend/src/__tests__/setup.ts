import "@testing-library/jest-dom";

// Ensure a clean in-memory localStorage for Zustand persist in Vitest + Node 26
const storageMap = new Map<string, string>();
const mockStorage: Storage = {
  get length() {
    return storageMap.size;
  },
  clear: () => storageMap.clear(),
  getItem: (key: string) => storageMap.get(key) ?? null,
  key: (index: number) => Array.from(storageMap.keys())[index] ?? null,
  removeItem: (key: string) => {
    storageMap.delete(key);
  },
  setItem: (key: string, value: string) => {
    storageMap.set(key, String(value));
  },
};

Object.defineProperty(globalThis, "localStorage", {
  value: mockStorage,
  writable: true,
});
