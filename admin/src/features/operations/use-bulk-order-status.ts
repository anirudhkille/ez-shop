"use client";

import * as React from "react";

import { useRouter } from "next/navigation";

import { toast } from "sonner";

import { clientFetch } from "@/lib/client-api";

import type {
  AttentionOrder,
  BulkOrderResultItem,
  BulkOrderStatusData,
  BulkOrderStatusPayload,
} from "@/features/operations/types";

export type FeedbackTone = "success" | "warning" | "error";

export interface BulkFeedback {
  tone: FeedbackTone;
  message: string;
  results?: BulkOrderResultItem[];
}

async function readResponse(response: Response): Promise<BulkOrderStatusPayload> {
  try {
    return (await response.json()) as BulkOrderStatusPayload;
  } catch {
    return { success: false, message: `Request failed (${response.status})` };
  }
}

function outcomeFeedback(data: BulkOrderStatusData): BulkFeedback {
  const message = `${data.updated} updated, ${data.skipped} skipped, ${data.failed} failed.`;
  const tone: FeedbackTone =
    data.failed > 0 ? "error" : data.updated > 0 ? "success" : "warning";
  return { tone, message, results: data.results };
}

function notifyFeedback(feedback: BulkFeedback) {
  if (feedback.tone === "success") toast.success(feedback.message);
  else if (feedback.tone === "error") toast.error(feedback.message);
  else toast.warning(feedback.message);
}

export function useBulkOrderStatus(items: AttentionOrder[]) {
  const router = useRouter();
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(
    () => new Set(),
  );
  const [targetStatus, setTargetStatus] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [feedback, setFeedback] = React.useState<BulkFeedback | null>(null);

  React.useEffect(() => {
    const pageIds = new Set(items.map((item) => item._id));
    setSelectedIds((current) => {
      const next = new Set<string>();
      for (const id of current) {
        if (pageIds.has(id)) next.add(id);
      }
      return next.size === current.size ? current : next;
    });
  }, [items]);

  const toggleAll = (checked: boolean | "indeterminate") => {
    const pageIds = items.map((item) => item._id);
    setSelectedIds((current) => {
      const next = new Set(current);
      for (const id of pageIds) {
        if (checked === true) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  };

  const toggleRow = (id: string, checked: boolean | "indeterminate") => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (checked === true) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const applyBulkUpdate = async () => {
    if (selectedIds.size === 0 || !targetStatus || submitting) return;

    setSubmitting(true);
    setFeedback(null);

    try {
      const response = await clientFetch(
        "/api/admin/ops/orders/bulk-status",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            orderIds: Array.from(selectedIds),
            orderStatus: targetStatus,
          }),
        },
      );
      const payload = await readResponse(response);

      if (!response.ok || payload.success === false || !payload.data) {
        const message =
          payload.message || `Request failed (${response.status})`;
        setFeedback({ tone: "error", message });
        toast.error(message);
        return;
      }

      const feedback = outcomeFeedback(payload.data);
      setFeedback(feedback);
      notifyFeedback(feedback);
      setSelectedIds(new Set());
      setTargetStatus("");
      router.refresh();
    } catch (error) {
      console.error("Bulk order status update failed", error);
      const message = "Could not reach the server. Try again.";
      setFeedback({ tone: "error", message });
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  return {
    selectedIds,
    targetStatus,
    setTargetStatus,
    submitting,
    feedback,
    toggleAll,
    toggleRow,
    applyBulkUpdate,
  };
}
