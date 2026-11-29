import { logger } from "@/config/logger";
import { createTtlCache } from "@/utils/ttl-cache";

export interface RedisCacheStore {
  get: <T>(key: string) => T | null | Promise<T | null>;
  set: (
    key: string,
    value: unknown,
    options: { ex: number },
  ) => unknown | Promise<unknown>;
  del: (key: string) => unknown | Promise<unknown>;
}

export interface SharedCacheLogger {
  warn: (payload: Record<string, unknown>, message?: string) => void;
}

export interface SharedCache<T> {
  load: (loader: () => T | Promise<T>) => Promise<T>;
  clear: () => Promise<void>;
}

const defaultLogger: SharedCacheLogger = {
  warn: (payload, message) => logger.warn(payload, message),
};

const readFromStore = async <T>(
  store: RedisCacheStore,
  key: string,
  cacheLogger: SharedCacheLogger,
): Promise<T | null> => {
  try {
    return await store.get<T>(key);
  } catch (error) {
    cacheLogger.warn(
      {
        err: error instanceof Error ? error.message : String(error),
        key,
      },
      "Redis cache read failed; using local cache",
    );

    return null;
  }
};

const writeToStore = async ({
  store,
  key,
  value,
  ttlSeconds,
  cacheLogger,
}: {
  store: RedisCacheStore;
  key: string;
  value: unknown;
  ttlSeconds: number;
  cacheLogger: SharedCacheLogger;
}) => {
  try {
    await store.set(key, value, { ex: ttlSeconds });
  } catch (error) {
    cacheLogger.warn(
      {
        err: error instanceof Error ? error.message : String(error),
        key,
      },
      "Redis cache write failed; local cache still holds the value",
    );
  }
};

/**
 * A Redis-backed cache with an in-process TTL cache underneath it. Redis is
 * optional: when it is not configured or fails, reads and writes fall back to
 * the local cache so callers keep working.
 */
export const createSharedCache = <T>(
  key: string,
  ttlSeconds: number,
  store: RedisCacheStore | null,
  cacheLogger: SharedCacheLogger = defaultLogger,
): SharedCache<T> => {
  const local = createTtlCache<T>(ttlSeconds * 1000);
  let generation = 0;

  return {
    async load(loader) {
      const localValue = local.peek();
      if (localValue !== undefined) return localValue;

      if (store) {
        const cached = await readFromStore<T>(store, key, cacheLogger);

        if (cached !== null) {
          local.prime(cached);
          return cached;
        }
      }

      const startedAt = generation;
      const value = await local.load(loader);

      if (store && startedAt === generation) {
        await writeToStore({
          store,
          key,
          value,
          ttlSeconds,
          cacheLogger,
        });
      }

      return value;
    },

    async clear() {
      generation += 1;
      local.clear();

      if (!store) return;

      const deleteKey = async () => {
        try {
          await store.del(key);
        } catch (error) {
          cacheLogger.warn(
            {
              err: error instanceof Error ? error.message : String(error),
              key,
            },
            "Redis cache delete failed; the key will expire on its ttl",
          );
        }
      };

      await deleteKey();

      // A second delete after a short delay closes the cross-instance window
      // where another instance could write a stale value after our first DEL.
      const timer = setTimeout(() => void deleteKey(), 1000);
      timer.unref?.();
    },
  };
};
