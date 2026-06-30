import { Schema, model } from "mongoose";

import { KeyStatus } from "../enums/key.enum";

import { IKey } from "../interfaces/key.interface";

const keySchema = new Schema<IKey>(
    {
        key_value: {
            type: String,
        },
        key_hash: {
            type: String,
        },
        key_prefix: {
            type: String,
        },
        key_suffix: {
            type: String,
        },
        status: {
            type: Number,
            enum: Object.values(KeyStatus),
            default: KeyStatus.UNUSED,
        },
        exp: {
            type: Number,
            default: 60,
        },
        used_at: {
            type: Date,
        },
        end_at: {
            type: Date,
        },
        created_by: {
            type: Schema.Types.ObjectId,
            ref: "User",
        },
        updated_by: {
            type: Schema.Types.ObjectId,
            ref: "User",
        },
        assigned_workstation: {
            type: Schema.Types.ObjectId,
            ref: "Workstation",
        },
    },
    {
        timestamps: {
            createdAt: "created_at",
            updatedAt: "updated_at",
        },
    }
);

keySchema.index({ key_hash: 1 }, { unique: true, sparse: true, name: "keys_hash_unique_idx" });
keySchema.index({ status: 1, end_at: 1 }, { name: "keys_status_end_at_idx" });
keySchema.index({ assigned_workstation: 1 }, { name: "keys_assigned_workstation_idx" });

export const KeyModel = model<IKey>("Key", keySchema);
