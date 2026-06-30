import { Document } from "mongoose";

export interface IHisReplayNonce extends Document {
    client_id: string;
    nonce: string;
    expires_at: Date;
    created_at: Date;
    updated_at: Date;
}
