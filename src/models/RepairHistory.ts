import mongoose, { Schema, type Document, type Model } from "mongoose";

export type RepairStatus = "doing" | "done";

export interface IRepairPart {
  materialId: mongoose.Types.ObjectId;
  code: string;
  name: string;
  unit?: string;
  qty: number;
}

export interface IRepairHistory extends Document {
  customerName: string;
  companyName: string;
  plate: string;
  staffNames: string[];
  parts: IRepairPart[];
  status: RepairStatus;
  repairedAt: Date;
  paidAmount: number;
  note?: string;
  createdBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const RepairPartSchema = new Schema<IRepairPart>(
  {
    materialId: {
      type: Schema.Types.ObjectId,
      ref: "Material",
      required: true,
    },
    code: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true },
    unit: { type: String, trim: true, default: "" },
    qty: { type: Number, required: true, min: 1 },
  },
  { _id: false }
);

const RepairHistorySchema = new Schema<IRepairHistory>(
  {
    customerName: { type: String, required: true, trim: true },
    companyName: { type: String, trim: true, default: "" },
    plate: { type: String, required: true, trim: true },
    staffNames: { type: [String], default: [] },
    parts: { type: [RepairPartSchema], default: [] },
    status: {
      type: String,
      enum: ["doing", "done"],
      default: "doing",
    },
    repairedAt: { type: Date, required: true, default: Date.now },
    paidAmount: { type: Number, default: 0, min: 0 },
    note: { type: String, trim: true, default: "" },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  {
    timestamps: true,
  }
);

RepairHistorySchema.index({ repairedAt: -1 });
RepairHistorySchema.index({ companyName: 1 });
RepairHistorySchema.index({ status: 1 });
RepairHistorySchema.index({ plate: 1 });
RepairHistorySchema.index({ staffNames: 1 });

if (process.env.NODE_ENV !== "production" && mongoose.models.RepairHistory) {
  mongoose.deleteModel("RepairHistory");
}

export const RepairHistory: Model<IRepairHistory> =
  mongoose.models.RepairHistory ||
  mongoose.model<IRepairHistory>("RepairHistory", RepairHistorySchema);
