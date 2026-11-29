import mongoose, { Document, Model, Schema, Types } from "mongoose";

export interface IPartnerBank extends Document {
  owner: Types.ObjectId;
  accountHolder: string;
  accountNumber: string;
  ifsc: string;
  upi?: string;
  status: "not_added" | "added" | "verified";
  createdAt: Date;
  updatedAt: Date;
}

const partnerBankSchema = new Schema<IPartnerBank>(
  {
    owner: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    accountHolder: {
      type: String,
      required: true,
      trim: true,
    },
    accountNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    ifsc: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    upi: {
      type: String,
      trim: true,
    },
    status: {
      type: String,
      enum: ["not_added", "added", "verified"],
      default: "not_added",
    },
  },
  { timestamps: true }
);

const PartnerBank: Model<IPartnerBank> =
  mongoose.models.PartnerBank ||
  mongoose.model<IPartnerBank>("PartnerBank", partnerBankSchema);

export default PartnerBank;
