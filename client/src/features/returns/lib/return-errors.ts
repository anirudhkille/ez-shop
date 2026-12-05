import { AxiosError } from "axios";

const RETURN_ERROR_MESSAGES: Record<string, string> = {
  VALIDATION_ERROR: "Please check the selected items and try again.",
  RETURN_ITEMS_EMPTY: "Select at least one item to return.",
  RETURN_DUPLICATE_LINE: "That item was selected twice. Refresh and try again.",
  RETURN_LINE_INVALID:
    "One of the selected items is no longer part of this order.",
  RETURN_QUANTITY_INVALID: "Choose a quantity within the available amount.",
  RETURN_PHOTO_LIMIT: "You can attach up to 3 photos.",
  RETURN_PHOTO_INVALID:
    "That photo could not be accepted. Use a JPEG, PNG, WebP, AVIF or GIF under 5 MB.",
  ORDER_NOT_DELIVERED: "Returns open after your order is delivered.",
  RETURN_WINDOW_CLOSED: "The 30-day return window has closed for this order.",
  GUEST_RETURN_UNSUPPORTED:
    "Guest orders can't be returned online. Please contact support.",
  PAYMENT_NOT_PAID:
    "This refund can't be processed until the order payment is marked paid.",
  PAYMENT_REFERENCE_MISSING:
    "This order is missing its payment reference. Please contact support.",
  REFUND_PROVIDER_MISMATCH:
    "This refund method doesn't match the original payment.",
  REFUND_AMOUNT_INVALID:
    "This return can't be refunded automatically. Please contact support.",
  UNAUTHORIZED: "Please sign in again to continue.",
  RETURN_FORBIDDEN: "You don't have access to this return.",
  RETURN_NOT_FOUND: "We couldn't find this return.",
  ORDER_NOT_FOUND: "We couldn't find this order.",
  RETURN_QUANTITY_EXCEEDED:
    "You've already returned all the available quantity for this item.",
  RETURN_STATE_INVALID: "This return can no longer be changed.",
  RETURN_ALREADY_ACTIVE: "A return for this order is already in progress.",
  REFUND_IN_PROGRESS: "A refund is already being processed for this return.",
  REFUND_ALREADY_PROCESSED: "This return has already been refunded.",
  STRIPE_REFUND_FAILED:
    "The card refund failed. Please try again later or contact support.",
};

type TReturnErrorBody = {
  message?: string;
  data?: { code?: string; details?: unknown } | null;
};

export const getReturnErrorMessage = (
  error: unknown,
  fallback = "Something went wrong. Please try again."
): string => {
  if (!(error instanceof AxiosError)) return fallback;

  const body = error.response?.data as TReturnErrorBody | undefined;
  const code = body?.data?.code;

  if (code && RETURN_ERROR_MESSAGES[code]) {
    return RETURN_ERROR_MESSAGES[code];
  }

  return body?.message || fallback;
};
