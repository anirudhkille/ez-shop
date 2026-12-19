import express from "express";

import { logger } from "@/config/logger";
import {
  INTERNAL_JOB_SECRET_HEADER,
  verifyInternalJobSecret,
} from "@/modules/outbox/outbox.secret";
import { drainOutbox } from "@/modules/outbox/outbox.service";
import { sendResponse } from "@/utils/response";

const router = express.Router();

router.post("/drain", async (req, res) => {
  const verdict = verifyInternalJobSecret(
    req.headers[INTERNAL_JOB_SECRET_HEADER],
    process.env.INTERNAL_JOB_SECRET,
  );

  if (verdict === "not_configured") {
    return sendResponse(res, 503, "Internal job processing is not configured", {
      code: "INTERNAL_JOBS_NOT_CONFIGURED",
    });
  }

  if (verdict !== "ok") {
    return sendResponse(res, 401, "Unauthorized", { code: "UNAUTHORIZED" });
  }

  try {
    const summary = await drainOutbox();
    return sendResponse(res, 200, "Outbox drained", summary);
  } catch (error) {
    logger.error(
      {
        err: error instanceof Error ? error.message : String(error),
      },
      "Failed to drain outbox",
    );

    return sendResponse(res, 500, "Failed to drain outbox", {
      code: "OUTBOX_DRAIN_FAILED",
    });
  }
});

export default router;
