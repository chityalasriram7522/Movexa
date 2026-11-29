import mongoose, { Document, Model, Schema, Types } from "mongoose";

export interface IPartnerDocs extends Document {
  owner: Types.ObjectId;
  aadharUrl?: string;
  licenseUrl?: string;
  rcUrl?: string;
  status: "pending" | "approved" | "rejected";
  rejectionReason?: string;
  createdAt: Date;
  updatedAt: Date;
}

const partnerDocsSchema = new Schema<IPartnerDocs>(
  {
    owner: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    aadharUrl: {
      type: String,
    },
    licenseUrl: {
      type: String,
    },
    rcUrl: {
      type: String,
    },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
    },
    rejectionReason: {
      type: String,
    },
  },
  { timestamps: true }
);

const PartnerDocs: Model<IPartnerDocs> =
  mongoose.models.PartnerDocs ||
  mongoose.model<IPartnerDocs>("PartnerDocs", partnerDocsSchema);

export default PartnerDocs;
