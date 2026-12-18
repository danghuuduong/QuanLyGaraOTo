import mongoose, { Schema, type Document, type Model } from "mongoose";

export type TransactionType = "thu" | "chi";
export type TransactionSource =
  | "repair"
  | "salary"
  | "advance"
  | "import_stock"
  | "parking"
  | string;

export interface ITransaction extends Document {
  type: TransactionType;
  source: TransactionSource;
  sourceId: string;
  amount: number;
  date: Date;
  note: string;
  createdBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const TransactionSchema = new Schema<ITransaction>(
  {
    type: {
      type: String,
      enum: ["thu", "chi"],
      required: true,
      index: true,
    },
    source: {
      type: String,
      required: true,
      trim: true,
    },
    sourceId: {
      type: String,
      required: true,
      trim: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    date: {
      type: Date,
      required: true,
      default: Date.now,
      index: true,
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


TransactionSchema.index({ date: -1, createdAt: -1 });
TransactionSchema.index({ type: 1, date: -1 });
TransactionSchema.index({ source: 1, sourceId: 1 }, { unique: true });


if (process.env.NODE_ENV !== "production" && mongoose.models.Transaction) {
  mongoose.deleteModel("Transaction");
}

export const Transaction: Model<ITransaction> =
  mongoose.models.Transaction ||
  mongoose.model<ITransaction>("Transaction", TransactionSchema);
