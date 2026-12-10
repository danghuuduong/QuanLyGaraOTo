import mongoose, { Schema, type Document, type Model } from "mongoose";

export type SalaryTransactionType = "payment" | "advance";

export interface ISalaryTransaction extends Document {
  employeeId: mongoose.Types.ObjectId;
  type: SalaryTransactionType;
  amount: number;
  month: string; // YYYY-MM
  transactionDate: Date;
  settledAmount: number;
  deductedAdvanceAmount: number;
  note: string;
  createdBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const SalaryTransactionSchema = new Schema<ISalaryTransaction>(
  {
    employeeId: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ["payment", "advance"],
      required: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 1,
    },
    month: {
      type: String,
      required: true,
      trim: true,
      match: /^\d{4}-\d{2}$/,
      index: true,
    },
    transactionDate: {
      type: Date,
      required: true,
      default: Date.now,
    },
    settledAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    deductedAdvanceAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    note: {
      type: String,
      trim: true,
      default: "",
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
  },
  {
    timestamps: true,
  }
);

SalaryTransactionSchema.index({ employeeId: 1, month: 1, transactionDate: -1 });

if (process.env.NODE_ENV !== "production" && mongoose.models.SalaryTransaction) {
  mongoose.deleteModel("SalaryTransaction");
}

export const SalaryTransaction: Model<ISalaryTransaction> =
  mongoose.models.SalaryTransaction ||
  mongoose.model<ISalaryTransaction>(
    "SalaryTransaction",
    SalaryTransactionSchema
  );
