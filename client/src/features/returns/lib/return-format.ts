import type { TReturnOrderRef } from "../types";

const DATE_FORMATTER = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  day: "numeric",
  month: "short",
  year: "numeric",
});

const DATE_TIME_FORMATTER = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

const toDate = (value?: string | null) => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

/** Renders UTC API timestamps in IST, per the design spec. */
export const formatReturnDate = (value?: string | null): string => {
  const date = toDate(value);
  return date ? DATE_FORMATTER.format(date) : "—";
};

export const formatReturnDateTime = (value?: string | null): string => {
  const date = toDate(value);
  return date ? DATE_TIME_FORMATTER.format(date) : "—";
};

export const getReturnOrderId = (order: TReturnOrderRef): string =>
  typeof order === "string" ? order : order._id;
