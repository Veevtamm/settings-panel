const listenersByKey = new Map<string, Set<() => void>>();
const NO_EXTRA_KEYS: readonly string[] = [];

function listenersFor(storageKey: string): Set<() => void> {
  let set = listenersByKey.get(storageKey);
  if (!set) {
    set = new Set();
    listenersByKey.set(storageKey, set);
  }
  return set;
}

export type LocalSettingsStoreOptions<T> = {
  storageKey: string;
  extraKeys?: readonly string[];
  getSnapshot: () => T;
  refreshSnapshot: () => void;
  save: (next: T) => void;
  serverSnapshot: T;
};

export type LocalSettingsStore<T> = {
  get: () => T;
  getServerSnapshot: () => T;
  set: (next: T | ((prev: T) => T)) => void;
  subscribe: (onChange: () => void) => () => void;
};

export function createLocalSettingsStore<T>(
  options: LocalSettingsStoreOptions<T>,
): LocalSettingsStore<T> {
  const {
    storageKey,
    extraKeys = NO_EXTRA_KEYS,
    getSnapshot,
    refreshSnapshot,
    save,
    serverSnapshot,
  } = options;

  const subscribe = (onChange: () => void) => {
    const listeners = listenersFor(storageKey);
    listeners.add(onChange);
    if (typeof window === "undefined") {
      return () => {
        listeners.delete(onChange);
      };
    }
    const onStorage = (event: StorageEvent) => {
      if (
        event.key === storageKey ||
        extraKeys.some((key) => key === event.key)
      ) {
        refreshSnapshot();
        onChange();
      }
    };
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(onChange);
      window.removeEventListener("storage", onStorage);
    };
  };

  const set = (next: T | ((prev: T) => T)) => {
    const resolved =
      typeof next === "function"
        ? (next as (prev: T) => T)(getSnapshot())
        : next;
    save(resolved);
    for (const listener of listenersFor(storageKey)) listener();
  };

  return {
    get: getSnapshot,
    getServerSnapshot: () => serverSnapshot,
    set,
    subscribe,
  };
}
