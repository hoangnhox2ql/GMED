import { Schema, model } from "mongoose";
import { ISystemConfig } from "../interfaces/system-config.interface";

const systemConfigSchema = new Schema<ISystemConfig>(
    {
        key: {
            type: String,
            required: [true, "Config key is required"],
            unique: true,
        },
        value: {
            type: String,
            required: [true, "Config value is required"],
        },
        created_by: { type: Schema.Types.ObjectId, ref: "User" },
        updated_by: { type: Schema.Types.ObjectId, ref: "User" },
    },
    {
        timestamps: {
            createdAt: "created_at",
            updatedAt: "updated_at",
        },
    }
);

export const SystemConfigModel = model<ISystemConfig>("SystemConfig", systemConfigSchema);
