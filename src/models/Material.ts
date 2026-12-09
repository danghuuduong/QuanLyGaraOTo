import mongoose, { Schema, type Document, type Model } from "mongoose";
import { LOW_STOCK_THRESHOLD } from "@/lib/material-status";

export interface IMaterial extends Document {
  code: string;
  name: string;
  codeNormalized: string;
  nameNormalized: string;
  unit?: string;
  stock: number;
  importPrice: number;
  minStock: number;
  lastImportedAt: Date;
  note?: string;
  createdAt: Date;
  updatedAt: Date;
}

const MaterialSchema = new Schema<IMaterial>(
  {
    code: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true },
    codeNormalized: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    nameNormalized: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    unit: { type: String, trim: true, default: "" },
    stock: { type: Number, required: true, min: 0, default: 0 },
    importPrice: { type: Number, required: true, min: 0, default: 0 },
    minStock: { type: Number, default: LOW_STOCK_THRESHOLD, min: 0 },
    lastImportedAt: { type: Date, required: true, default: Date.now },
    note: { type: String, trim: true, default: "" },
  },
  {
    timestamps: true,
  }
);

MaterialSchema.index({ stock: 1 });
MaterialSchema.index({ lastImportedAt: -1 });

export const Material: Model<IMaterial> =
  mongoose.models.Material ||
  mongoose.model<IMaterial>("Material", MaterialSchema);
