import { Schema, model } from "mongoose";
import { IHisReplayNonce } from "../interfaces/his-replay-nonce.interface";

const HisReplayNonceSchema = new Schema<IHisReplayNonce>(
    {
        client_id: {
            type: String,
            required: true,
            trim: true,
        },
        nonce: {
            type: String,
            required: true,
            trim: true,
        },
        expires_at: {
            type: Date,
            required: true,
        },
    },
    {
        timestamps: {
            createdAt: "created_at",
            updatedAt: "updated_at",
        },
    }
);

HisReplayNonceSchema.index(
    { client_id: 1, nonce: 1 },
    { unique: true, name: "his_replay_nonces_client_nonce_unique_idx" }
);
HisReplayNonceSchema.index(
    { expires_at: 1 },
    { expireAfterSeconds: 0, name: "his_replay_nonces_expires_at_ttl_idx" }
);

export const HisReplayNonceModel = model<IHisReplayNonce>(
    "HisReplayNonce",
    HisReplayNonceSchema
);
