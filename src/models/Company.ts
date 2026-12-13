import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface ICompany extends Document {
  name: string;
  address: string;
  phone: string;
  representative: string;
  totalRevenue: number;
  createdAt: Date;
  updatedAt: Date;
}

const CompanySchema = new Schema<ICompany>(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      maxlength: 120,
    },
    address: {
      type: String,
      trim: true,
      default: "",
      maxlength: 255,
    },
    phone: {
      type: String,
      trim: true,
      default: "",
      maxlength: 30,
    },
    representative: {
      type: String,
      trim: true,
      default: "",
      maxlength: 120,
    },
    totalRevenue: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  { timestamps: true }
);

if (process.env.NODE_ENV !== "production" && mongoose.models.Company) {
  mongoose.deleteModel("Company");
}

export const Company: Model<ICompany> =
  mongoose.models.Company || mongoose.model<ICompany>("Company", CompanySchema);
