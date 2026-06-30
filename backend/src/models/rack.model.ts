import { Schema, model } from "mongoose";
import { IRack } from "../interfaces/rack.interface";

const rackSchema = new Schema<IRack>(
    {
        rack_code: {
            type: String,
            required: [true, "Rack code is required"],
            unique: true,
        },
        first_position: {
            type: Number,
            required: [true, "First position is required"],
        },
        last_position: {
            type: Number,
            required: [true, "Last position is required"],
        },
        position_total: {
            type: Number,
            required: [true, "Total position is required"],
        },
        position_used: {
            type: Number,
            required: [true, "Used position is required"],
        },
        created_by: { type: Schema.Types.ObjectId, ref: "User" },
        updated_by: { type: Schema.Types.ObjectId, ref: "User" },
        device: { type: Schema.Types.ObjectId, ref: "Device" },
    },
    {
        timestamps: {
            createdAt: "created_at",
            updatedAt: "updated_at",
        },
    }
);

export const RackModel = model<IRack>("Rack", rackSchema);
