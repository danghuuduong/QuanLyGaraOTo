import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IRoleSetting extends Document {
  role: "staff" | "moderator";
  permissions: string[];
  updatedAt: Date;
}

const RoleSettingSchema = new Schema<IRoleSetting>(
  {
    role: {
      type: String,
      enum: ["staff", "moderator"],
      required: true,
      unique: true,
    },
    permissions: {
      type: [String],
      default: [],
    },
  },
  { timestamps: true }
);

if (process.env.NODE_ENV !== "production" && mongoose.models.RoleSetting) {
  mongoose.deleteModel("RoleSetting");
}

export const RoleSetting: Model<IRoleSetting> =
  mongoose.models.RoleSetting ||
  mongoose.model<IRoleSetting>("RoleSetting", RoleSettingSchema);
