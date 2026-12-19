import type { IAuditActor } from "@/features/audit/types";

export function formatAuditDateTime(value?: string | null) {
  if (!value) return "—";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZone: "Asia/Kolkata",
  }).format(date);
}

export function shortAuditId(id?: string | null) {
  if (!id) return "—";
  return id.length > 8 ? id.slice(-8) : id;
}

export function auditActorLabel(actor?: IAuditActor | null) {
  if (!actor) return "System";
  return actor.email || actor.name || "System";
}
