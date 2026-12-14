import mongoose, { Schema, type Document, type Model } from "mongoose";
import {
  EMPLOYEE_POSITIONS,
  type EmployeePosition,
} from "@/lib/employee-positions";

export interface IEmployee extends Document {
  name: string;
  phone: string;
  position: EmployeePosition;
  joinedAt: Date;
  baseSalary: number;
  totalAdvanceAmount: number;
  address: string;
  avatar: string;
  username: string;
  usernameNormalized: string;
  userId?: mongoose.Types.ObjectId;
  permissions?: string[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  dob?: Date;
}

const EmployeeSchema = new Schema<IEmployee>(
  {
    name: { type: String, required: true, trim: true },
    phone: { type: String, trim: true, default: "" },
    position: {
      type: String,
      enum: EMPLOYEE_POSITIONS.map((p) => p.value),
      required: true,
    },
    joinedAt: { type: Date, required: true, default: Date.now },
    baseSalary: { type: Number, required: true, min: 0, default: 0 },
    totalAdvanceAmount: { type: Number, min: 0, default: 0 },
    address: { type: String, trim: true, default: "" },
    avatar: { type: String, trim: true, default: "" },
    username: { type: String, required: true, trim: true },
    usernameNormalized: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    userId: { type: Schema.Types.ObjectId, ref: "User" },
    permissions: { type: [String], default: [] },
    isActive: { type: Boolean, default: true },
    dob: { type: Date },
  },
  {
    timestamps: true,
  }
);

EmployeeSchema.index({ position: 1 });
EmployeeSchema.index({ joinedAt: -1 });

if (process.env.NODE_ENV !== "production" && mongoose.models.Employee) {
  mongoose.deleteModel("Employee");
}

export const Employee: Model<IEmployee> =
  mongoose.models.Employee ||
  mongoose.model<IEmployee>("Employee", EmployeeSchema);
