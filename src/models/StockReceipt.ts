import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IStockReceipt extends Document {
  materialId: mongoose.Types.ObjectId;
  materialCode: string;
  materialName: string;
  quantity: number;
  importPrice: number;
  importedAt: Date;
  note?: string;
  createdBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const StockReceiptSchema = new Schema<IStockReceipt>(
  {
    materialId: {
      type: Schema.Types.ObjectId,
      ref: "Material",
      required: true,
      index: true,
    },
    materialCode: { type: String, required: true, trim: true },
    materialName: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 0 },
    importPrice: { type: Number, required: true, min: 0, default: 0 },
    importedAt: { type: Date, required: true, default: Date.now },
    note: { type: String, trim: true, default: "" },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  {
    timestamps: true,
  }
);

export const StockReceipt: Model<IStockReceipt> =
  mongoose.models.StockReceipt ||
  mongoose.model<IStockReceipt>("StockReceipt", StockReceiptSchema);
