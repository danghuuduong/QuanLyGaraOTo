import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IStockExportItem {
  materialId: mongoose.Types.ObjectId;
  code: string;
  name: string;
  qty: number;
}

export interface IStockExportHistory extends Document {
  sourceId: string; // id phiếu sửa
  date: Date;
  customerName: string;
  plate: string;
  companyName: string;
  staffNames: string[];
  note: string;
  items: IStockExportItem[];
  createdAt: Date;
  updatedAt: Date;
}

const StockExportItemSchema = new Schema<IStockExportItem>(
  {
    materialId: {
      type: Schema.Types.ObjectId,
      ref: "Material",
      required: true,
    },
    code: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true },
    qty: { type: Number, required: true, min: 1 },
  },
  { _id: false }
);

const StockExportHistorySchema = new Schema<IStockExportHistory>(
  {
    sourceId: {
      type: String,
      required: true,
      trim: true,
      unique: true,
    },
    date: { type: Date, required: true, default: Date.now, index: true },
    customerName: { type: String, required: true, trim: true },
    plate: { type: String, required: true, trim: true },
    companyName: { type: String, trim: true, default: "" },
    staffNames: { type: [String], default: [] },
    note: { type: String, trim: true, default: "" },
    items: { type: [StockExportItemSchema], default: [] },
  },
  {
    timestamps: true,
  }
);

if (
  process.env.NODE_ENV !== "production" &&
  mongoose.models.StockExportHistory
) {
  mongoose.deleteModel("StockExportHistory");
}

export const StockExportHistory: Model<IStockExportHistory> =
  mongoose.models.StockExportHistory ||
  mongoose.model<IStockExportHistory>(
    "StockExportHistory",
    StockExportHistorySchema
  );
