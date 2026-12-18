import mongoose, { Schema, type Document, type Model } from "mongoose";

export type ParkingStatus = "đang gửi" | "đã lấy";

export interface IParkingRecord extends Document {
  senderName: string;
  licensePlate: string;
  checkInAt: Date;
  checkOutAt?: Date | null;
  dailyPrice: number;
  finalDays?: number;
  finalAmount?: number;
  note: string;
  status: ParkingStatus;
  createdAt: Date;
  updatedAt: Date;
}

const ParkingRecordSchema = new Schema<IParkingRecord>(
  {
    senderName: { type: String, required: true, trim: true, maxlength: 120 },
    licensePlate: { type: String, required: true, trim: true, maxlength: 30 },
    checkInAt: { type: Date, required: true, default: Date.now },
    checkOutAt: { type: Date, default: null },
    dailyPrice: { type: Number, required: true, min: 1 },
    finalDays: { type: Number, min: 0 },
    finalAmount: { type: Number, min: 0 },
    note: { type: String, trim: true, default: "", maxlength: 500 },
    status: {
      type: String,
      enum: ["đang gửi", "đã lấy"],
      default: "đang gửi",
    },
  },
  {
    timestamps: true,
  }
);

ParkingRecordSchema.index({ createdAt: -1 });
ParkingRecordSchema.index({ status: 1 });

if (process.env.NODE_ENV !== "production" && mongoose.models.ParkingRecord) {
  mongoose.deleteModel("ParkingRecord");
}

export const ParkingRecord: Model<IParkingRecord> =
  mongoose.models.ParkingRecord ||
  mongoose.model<IParkingRecord>("ParkingRecord", ParkingRecordSchema);
