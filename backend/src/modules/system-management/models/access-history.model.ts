import { Schema, model } from "mongoose";
import {
    IAccessHistory,
    IMiscellany,
} from "../interfaces/access-history.interface";

const MiscellanySchema: Schema = new Schema<IMiscellany>(
    {
        status: { type: Number, required: true },
        request_body: { type: Schema.Types.Mixed },
        message: { type: String },
        request_id: { type: String },
        query_fields: [{ type: String }],
    },
    { _id: false }
);

const AccessHistorySchema: Schema = new Schema<IAccessHistory>(
    {
        username: { type: String, required: true },
        actor_type: { type: String },
        actor_id: { type: String },
        actor_display: { type: String },
        api: { type: String, required: true },
        route_template: { type: String },
        http_method: {
            type: String,
            enum: ["GET", "POST", "PUT", "PATCH", "DELETE"],
            required: true,
        },
        function_name: { type: String },
        ip_address: { type: String, required: true },
        device_name: { type: String },
        device_model: { type: String },
        device_type: { type: String },
        os_name: { type: String },
        os_ver: { type: String },
        os_type: { type: String },
        browser_name: { type: String },
        browser_ver: { type: String },
        browser_type: { type: String },
        miscellany: MiscellanySchema,
    },
    {
        timestamps: {
            createdAt: "created_at",
            updatedAt: "updated_at",
        },
    }
);

// Index cho tra cứu nhanh
AccessHistorySchema.index({ username: 1 });
AccessHistorySchema.index({ actor_type: 1, actor_id: 1, created_at: -1 });
AccessHistorySchema.index({ api: 1, created_at: -1 });
AccessHistorySchema.index({ route_template: 1, created_at: -1 });
AccessHistorySchema.index({ function_name: 1, created_at: -1 });
AccessHistorySchema.index({ http_method: 1, created_at: -1 });
AccessHistorySchema.index({ "miscellany.status": 1, created_at: -1 });
AccessHistorySchema.index({ created_at: -1 });
AccessHistorySchema.index(
    {
        username: "text",
        api: "text",
        function_name: "text",
    },
    { name: "access_history_text_search_idx" }
);

// TTL Index: Tự động xóa log sau 90 ngày (90 * 24 * 60 * 60 giây)
AccessHistorySchema.index({ created_at: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 });

export const AccessHistoryModel = model<IAccessHistory>(
    "AccessHistory",
    AccessHistorySchema
);
