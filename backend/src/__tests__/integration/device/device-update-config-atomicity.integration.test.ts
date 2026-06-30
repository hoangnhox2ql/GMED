import mongoose, { Types } from "mongoose";

import { validateEnv } from "../../../config/env.config";
import { DeviceCRUDService } from "../../../modules/device-management/services/device-crud.service";
import { DeviceModel } from "../../../modules/device-management/models/device.model";
import { DeviceStatus } from "../../../modules/device-management/enums/device.enum";
import ConflictError from "../../../errors/conflict.error";

const env = validateEnv()!;

describe("DeviceCRUDService.updateDevice idle guard", () => {
    const crud = new DeviceCRUDService();
    const actorId = new Types.ObjectId().toString();

    beforeAll(async () => {
        if (mongoose.connection.readyState === 0) {
            await mongoose.connect(env.MONGO_DB_URI);
        }
    });

    afterAll(async () => {
        await DeviceModel.collection.deleteMany({ device_code: /^n3b_updcfg_/ });
        await mongoose.disconnect();
    });

    const insertDevice = async (_id: Types.ObjectId, status: number) => {
        await DeviceModel.collection.insertOne({
            _id,
            device_code: `n3b_updcfg_${_id}`,
            device_name: `n3b_updcfg_name_${_id}`,
            status,
        });
    };

    it("reconfigures an idle device", async () => {
        const _id = new Types.ObjectId();
        await insertDevice(_id, DeviceStatus.NOT_CHECKED);

        const updated = await crud.updateDevice(actorId, _id.toString(), {
            device_code: `n3b_updcfg_new_${_id}`,
        } as any);

        expect(updated).toBeTruthy();
        const after = await DeviceModel.collection.findOne({ _id });
        expect(after?.device_code).toBe(`n3b_updcfg_new_${_id}`);
    });

    it("rejects a configuration change on a busy (ACTIVE) device", async () => {
        const _id = new Types.ObjectId();
        await insertDevice(_id, DeviceStatus.ACTIVE);

        await expect(
            crud.updateDevice(actorId, _id.toString(), {
                device_code: `n3b_updcfg_new_${_id}`,
            } as any)
        ).rejects.toBeInstanceOf(ConflictError);

        const after = await DeviceModel.collection.findOne({ _id });
        expect(after?.device_code).toBe(`n3b_updcfg_${_id}`);
    });
});
