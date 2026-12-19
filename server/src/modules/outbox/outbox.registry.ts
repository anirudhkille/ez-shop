export interface OutboxHandlerContext {
  id: string;
  type: string;
  attempts: number;
  maxAttempts: number;
  idempotencyKey?: string;
}

/**
 * Handlers must be idempotent: the outbox guarantees at-least-once delivery,
 * so a crashed worker or expired lock can run the same job again.
 */
export type OutboxHandler = (
  payload: unknown,
  context: OutboxHandlerContext,
) => void | Promise<void>;

const handlers = new Map<string, OutboxHandler>();

export const registerOutboxHandler = (
  type: string,
  handler: OutboxHandler,
): (() => void) => {
  const key = type.trim();

  if (!key) {
    throw new Error("Outbox handler type must be a non-empty string");
  }

  handlers.set(key, handler);

  return () => {
    if (handlers.get(key) === handler) handlers.delete(key);
  };
};

export const getOutboxHandler = (type: string): OutboxHandler | undefined =>
  handlers.get(type.trim());

export const hasOutboxHandler = (type: string): boolean =>
  handlers.has(type.trim());

/** Test helper to isolate registry state between cases. */
export const clearOutboxHandlers = (): void => {
  handlers.clear();
};
