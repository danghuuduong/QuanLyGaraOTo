import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface ICompany extends Document {
  name: string;
  address: string;
  phone: string;
  representative: string;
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
  },
  { timestamps: true }
);

export const Company: Model<ICompany> =
  mongoose.models.Company || mongoose.model<ICompany>("Company", CompanySchema);
