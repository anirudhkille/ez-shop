import { z } from "zod";

import {
  objectIdSchema,
  paginationQuerySchema,
} from "@/validation/common.schema";
import { SECURITY_EVENT_NAMES } from "@/modules/security/security.model";

export const securityEventsQuerySchema = paginationQuerySchema.extend({
  scope: z.enum(["user", "admin"]).optional(),
  event: z.enum(SECURITY_EVENT_NAMES).optional(),
});

export const securitySessionsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const securityLockoutsQuerySchema = paginationQuerySchema.extend({
  scope: z.enum(["user", "admin"]).optional(),
  active: z
    .enum(["true", "false"])
    .transform((value) => value === "true")
    .optional(),
});

export const securityLockoutIdParamSchema = z.object({
  id: objectIdSchema,
});
