import mongoose, { Types } from "mongoose";

import { validateEnv } from "../../../config/env.config";
import { KeyService } from "../../../modules/device-management/services/key.service";
import { KeyModel } from "../../../modules/device-management/models/key.model";
import { KeyStatus } from "../../../modules/device-management/enums/key.enum";

const env = validateEnv()!;
const DAY_MS = 24 * 60 * 60 * 1000;

describe("KeyService.extendKey atomicity", () => {
    const service = new KeyService();
    const userId = new Types.ObjectId().toString();

    beforeAll(async () => {
        if (mongoose.connection.readyState === 0) {
            await mongoose.connect(env.MONGO_DB_URI);
        }
    });

    afterAll(async () => {
        await KeyModel.collection.deleteMany({ key_value: /^n3a_extend_/ });
        await mongoose.disconnect();
    });

    it("applies concurrent extensions to an unused key without a lost update", async () => {
        const _id = new Types.ObjectId();
        await KeyModel.collection.insertOne({
            _id,
            key_value: `n3a_extend_${_id}`,
            status: KeyStatus.UNUSED,
            exp: 10,
        });

        await Promise.all([
            service.extendKey(userId, _id.toString(), 5),
            service.extendKey(userId, _id.toString(), 5),
        ]);

        const after = await KeyModel.collection.findOne({ _id });
        // 10 + 5 + 5; a non-atomic read-modify-write would lose one and yield 15.
        expect(after?.exp).toBe(20);
    });

    it("accumulates concurrent extensions on a future-dated used key", async () => {
        const _id = new Types.ObjectId();
        const base = new Date(Date.now() + 30 * DAY_MS);
        await KeyModel.collection.insertOne({
            _id,
            key_value: `n3a_extend_${_id}`,
            status: KeyStatus.USED,
            end_at: base,
        });

        await Promise.all([
            service.extendKey(userId, _id.toString(), 5),
            service.extendKey(userId, _id.toString(), 5),
        ]);

        const after = await KeyModel.collection.findOne({ _id });
        expect(new Date(after!.end_at).getTime()).toBe(base.getTime() + 10 * DAY_MS);
    });
});
