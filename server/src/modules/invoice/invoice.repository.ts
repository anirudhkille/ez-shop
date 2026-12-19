import mongoose from "mongoose";

import InvoiceCounter from "@/modules/invoice/invoice-counter.model";
import type { IInvoice } from "@/modules/invoice/invoice.model";
import Invoice from "@/modules/invoice/invoice.model";
import type { TransactionSession } from "@/utils/transaction";

const isDuplicateKey = (error: unknown) =>
  typeof error === "object" &&
  error !== null &&
  "code" in error &&
  (error as { code?: number }).code === 11000;

/**
 * Sequential, human-readable reference, e.g. INV-2026-000042.
 *
 * The number is allocated from a counter document with an atomic `$inc`, so two
 * concurrent invoices can never compute the same next value. The counter is
 * seeded from the highest legacy invoice first, which keeps existing installs
 * continuing where they left off. The seed is idempotent (`$max`), and the
 * duplicate-key branch covers two processes creating the counter at once.
 */
export const nextInvoiceNumber = async (
  session: TransactionSession = null,
): Promise<string> => {
  const year = new Date().getFullYear();
  const prefix = `INV-${year}-`;
  const counterId = String(year);

  const lastQuery = Invoice.findOne({
    invoiceNumber: new RegExp(`^${prefix}`),
  })
    .sort({ invoiceNumber: -1 })
    .select("invoiceNumber");
  if (session) lastQuery.session(session);
  const last = await lastQuery.lean();

  const parsed = last
    ? Number.parseInt(last.invoiceNumber.slice(prefix.length), 10)
    : 0;
  const lastSeq = Number.isNaN(parsed) ? 0 : parsed;

  try {
    await InvoiceCounter.updateOne(
      { _id: counterId },
      { $max: { seq: lastSeq } },
      { upsert: true, ...(session ? { session } : {}) },
    );
  } catch (error) {
    // Another process created the counter between the read and the upsert.
    if (!isDuplicateKey(error)) throw error;
  }

  const counter = await InvoiceCounter.findOneAndUpdate(
    { _id: counterId },
    { $inc: { seq: 1 } },
    { new: true, ...(session ? { session } : {}) },
  ).lean();

  if (!counter) {
    throw new Error("Invoice counter could not be allocated");
  }

  return `${prefix}${String(counter.seq).padStart(6, "0")}`;
};

/** Returns a plain object so callers can spread it, like every read above. */
export const create = async (
  data: Partial<IInvoice>,
  session: TransactionSession = null,
) => {
  const invoice = new Invoice(data);
  await invoice.save(session ? { session } : undefined);
  return invoice.toObject();
};

export const findByOrder = async (
  orderId: string,
  session: TransactionSession = null,
) => {
  const query = Invoice.findOne({ order: orderId });
  if (session) query.session(session);
  return await query.lean();
};

export const deleteByOrder = async (
  orderId: string,
  session: TransactionSession = null,
) => {
  return await Invoice.deleteOne(
    { order: orderId },
    session ? { session } : {},
  );
};

/**
 * Resolves an invoice for a user request. `userId` scopes the lookup so one
 * customer cannot read another's invoice by guessing an order id.
 */
export const findForUser = async (
  orderId: string,
  userId?: string | null,
): Promise<(IInvoice & { _id: unknown }) | null> => {
  const filter: Record<string, unknown> = { order: orderId };

  if (userId) {
    filter.user = userId;
  }

  return await Invoice.findOne(filter).lean();
};

export const isValidOrderId = (value: string) =>
  mongoose.Types.ObjectId.isValid(value);
