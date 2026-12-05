import { clientFetch } from "@/lib/client-api";

import type {
  IPagination,
  IReturnRequest,
  RefundMethod,
  RefundProvider,
} from "@/types";

export interface ReturnStatusPayload {
  status: "approved" | "rejected" | "received" | "cancelled";
  adminNotes?: string;
  rejectionReason?: string;
  items?: { orderLineId: string; restock: boolean }[];
}

export interface ReturnRefundPayload {
  provider: RefundProvider;
  method?: RefundMethod;
  reference?: string;
  notes?: string;
  shippingReimbursement?: number;
}

export interface ReturnResult<T> {
  success: boolean;
  message: string;
  data?: T;
  code?: string;
}

type RawResponse<T> = {
  success?: boolean;
  message?: string;
  data?: T;
  pagination?: IPagination;
  code?: string;
};

async function readJson<T>(response: Response): Promise<RawResponse<T>> {
  try {
    return (await response.json()) as RawResponse<T>;
  } catch {
    return {};
  }
}

function extractCode(body: unknown) {
  if (!body || typeof body !== "object") return undefined;

  const record = body as Record<string, unknown>;
  if (typeof record.code === "string") return record.code;

  const data = record.data;
  if (data && typeof data === "object") {
    const code = (data as Record<string, unknown>).code;
    if (typeof code === "string") return code;
  }

  return undefined;
}

function failed<T>(response: Response, body: RawResponse<T>): ReturnResult<T> {
  return {
    success: false,
    message: body.message || `Request failed (${response.status})`,
    code: extractCode(body),
  };
}

export async function updateReturnStatus(
  id: string,
  payload: ReturnStatusPayload
): Promise<ReturnResult<IReturnRequest>> {
  const response = await clientFetch(`/api/returns/${id}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const body = await readJson<IReturnRequest>(response);

  if (!response.ok || body.success === false) {
    return failed(response, body);
  }

  return {
    success: true,
    message: body.message || "Return updated",
    data: body.data,
  };
}

export async function refundReturn(
  id: string,
  payload: ReturnRefundPayload
): Promise<ReturnResult<IReturnRequest>> {
  const response = await clientFetch(`/api/returns/${id}/refund`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const body = await readJson<IReturnRequest>(response);

  if (!response.ok || body.success === false) {
    return failed(response, body);
  }

  return {
    success: true,
    message: body.message || "Refund recorded",
    data: body.data,
  };
}
