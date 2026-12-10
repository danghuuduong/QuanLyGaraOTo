import mongoose, { Schema, type Document, type Model } from "mongoose";

export type LeaveType = "paid" | "unpaid";

export interface IEmployeeLeave extends Document {
  employeeId: mongoose.Types.ObjectId;
  date: string; // YYYY-MM-DD
  year: number;
  month: string; // YYYY-MM
  type: LeaveType;
  createdBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const EmployeeLeaveSchema = new Schema<IEmployeeLeave>(
  {
    employeeId: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
      index: true,
    },
    date: {
      type: String,
      required: true,
      trim: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
    year: {
      type: Number,
      required: true,
      index: true,
    },
    month: {
      type: String,
      required: true,
      trim: true,
      match: /^\d{4}-\d{2}$/,
      index: true,
    },
    type: {
      type: String,
      enum: ["paid", "unpaid"],
      required: true,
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

EmployeeLeaveSchema.index({ employeeId: 1, date: 1 }, { unique: true });

if (process.env.NODE_ENV !== "production" && mongoose.models.EmployeeLeave) {
  mongoose.deleteModel("EmployeeLeave");
}

export const EmployeeLeave: Model<IEmployeeLeave> =
  mongoose.models.EmployeeLeave ||
  mongoose.model<IEmployeeLeave>("EmployeeLeave", EmployeeLeaveSchema);
