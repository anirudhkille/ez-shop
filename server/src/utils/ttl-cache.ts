export interface TtlCache<T> {
  load: (loader: () => T | Promise<T>) => Promise<T>;
  peek: () => T | undefined;
  prime: (value: T) => void;
  clear: () => void;
}

export const createTtlCache = <T>(ttlMs: number): TtlCache<T> => {
  let value: T | undefined;
  let expiresAt = 0;
  let generation = 0;
  let inFlight: Promise<T> | null = null;

  return {
    clear: () => {
      value = undefined;
      expiresAt = 0;
      generation += 1;
      inFlight = null;
    },

    load: (loader) => {
      if (value !== undefined && expiresAt > Date.now()) {
        return Promise.resolve(value);
      }

      if (!inFlight) {
        const startedAt = generation;

        inFlight = Promise.resolve(loader())
          .then((loaded) => {
            if (startedAt === generation) {
              value = loaded;
              expiresAt = Date.now() + ttlMs;
            }

            return loaded;
          })
          .finally(() => {
            if (startedAt === generation) inFlight = null;
          });
      }

      return inFlight;
    },

    prime: (nextValue) => {
      value = nextValue;
      expiresAt = Date.now() + ttlMs;
    },

    peek: () =>
      value !== undefined && expiresAt > Date.now() ? value : undefined,
  };
};
