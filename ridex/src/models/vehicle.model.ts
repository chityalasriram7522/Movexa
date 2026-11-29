import mongoose, { Document, Model, Schema, Types } from "mongoose";

export type VehicleType = "bike" | "auto" | "car" | "loading" | "truck";

export interface IVehicle extends Document {
  owner: Types.ObjectId;
  type: VehicleType;
  number: string;
  vehicleModel: string;
  imageUrl?: string;
  baseFare?: number;
  pricePerKm?: number;
  waitingCharge?: number;
  status: "pending" | "approved" | "rejected";
  rejectionReason?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const vehicleSchema = new Schema<IVehicle>(
  {
    owner: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    type: {
      type: String,
      enum: ["bike", "auto", "car", "loading", "truck"],
      required: true,
    },
    number: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    vehicleModel: {
      type: String,
      required: true,
      trim: true,
    },
    imageUrl: {
      type: String,
    },
    baseFare: {
      type: Number,
    },
    pricePerKm: {
      type: Number,
    },
    waitingCharge: {
      type: Number,
    },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
    },
    rejectionReason: {
      type: String,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

const Vehicle: Model<IVehicle> =
  mongoose.models.Vehicle || mongoose.model<IVehicle>("Vehicle", vehicleSchema);

export default Vehicle;
