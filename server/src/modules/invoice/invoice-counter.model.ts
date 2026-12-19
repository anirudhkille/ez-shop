import mongoose from "mongoose";

export interface IInvoiceCounter {
  _id: string;
  seq: number;
}

/**
 * One counter document per invoice year. Kept in its own collection so the
 * number is allocated by an atomic `$inc` instead of a read-then-insert race.
 */
const invoiceCounterSchema = new mongoose.Schema<IInvoiceCounter>(
  {
    _id: {
      type: String,
      required: true,
    },
    seq: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
  },
  { versionKey: false },
);

export default mongoose.model<IInvoiceCounter>(
  "InvoiceCounter",
  invoiceCounterSchema,
);
