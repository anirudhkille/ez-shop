import { logger } from "@/config/logger";
import {
  hasOutboxHandler,
  registerOutboxHandler,
} from "@/modules/outbox/outbox.registry";

export const OUTBOX_NOOP_JOB_TYPE = "maintenance.noop";

/**
 * Safe example handler proving the default wiring. Feature modules can register
 * their own types from their module bootstrap via registerOutboxHandler().
 */
export const registerDefaultOutboxHandlers = (): void => {
  if (hasOutboxHandler(OUTBOX_NOOP_JOB_TYPE)) return;

  registerOutboxHandler(OUTBOX_NOOP_JOB_TYPE, (_payload, context) => {
    logger.debug(
      { jobId: context.id, jobType: context.type },
      "Outbox noop handler ran",
    );
  });
};
