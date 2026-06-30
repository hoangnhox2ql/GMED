import { HisReplayNonceModel } from "../models/his-replay-nonce.model";

export class HisReplayNonceRepository {
    create = (clientId: string, nonce: string, expiresAt: Date) => {
        return HisReplayNonceModel.create({
            client_id: clientId,
            nonce,
            expires_at: expiresAt,
        });
    };
}
