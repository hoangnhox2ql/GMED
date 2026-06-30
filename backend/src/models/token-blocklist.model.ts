import { Schema, model, models, Types } from "mongoose";

export interface ITokenBlocklist {
    jti: string;
    tokenType: "access" | "refresh";
    userId?: Types.ObjectId | string;
    expiresAt: Date;
    created_at: Date;
}

const TokenBlocklistSchema = new Schema<ITokenBlocklist>(
    {
        jti: { type: String, required: true, unique: true, index: true },
        tokenType: {
            type: String,
            required: true,
            enum: ["access", "refresh"],
        },
        userId: { type: Schema.Types.ObjectId, ref: "User" },
        expiresAt: { type: Date, required: true, index: { expires: 0 } },
        created_at: { type: Date, default: Date.now },
    },
    {
        versionKey: false,
    }
);

export const TokenBlocklistModel =
    models.TokenBlocklist ||
    model<ITokenBlocklist>("TokenBlocklist", TokenBlocklistSchema);
