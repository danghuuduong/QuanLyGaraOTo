import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface ICustomer extends Document {
    name: string;
    plate: string;
    companyName: string;
    totalRevenue: number;
    createdAt: Date;
    updatedAt: Date;
}

const CustomerSchema = new Schema<ICustomer>(
    {
        name: { type: String, required: true, trim: true, maxlength: 120 },
        plate: { type: String, required: true, trim: true, maxlength: 30 },
        companyName: { type: String, trim: true, default: "", maxlength: 120 },
        totalRevenue: { type: Number, default: 0, min: 0 },
    },
    {
        timestamps: true,
    }
);

CustomerSchema.index({ name: 1 });

if (process.env.NODE_ENV !== "production" && mongoose.models.Customer) {
    mongoose.deleteModel("Customer");
}

export const Customer: Model<ICustomer> =
    mongoose.models.Customer ||
    mongoose.model<ICustomer>("Customer", CustomerSchema);