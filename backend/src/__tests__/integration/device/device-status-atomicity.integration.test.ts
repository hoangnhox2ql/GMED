import mongoose, { Types } from "mongoose";

import { validateEnv } from "../../../config/env.config";
import { DeviceCRUDService } from "../../../modules/device-management/services/device-crud.service";
import { DeviceModel } from "../../../modules/device-management/models/device.model";
import { DeviceStatus } from "../../../modules/device-management/enums/device.enum";

const env = validateEnv()!;

describe("Device status transition atomicity", () => {
    const crud = new DeviceCRUDService();

    beforeAll(async () => {
        if (mongoose.connection.readyState === 0) {
            await mongoose.connect(env.MONGO_DB_URI);
        }
    });

    afterAll(async () => {
        await DeviceModel.collection.deleteMany({
            device_code: /^n3a_devstatus_/,
        });
        await mongoose.disconnect();
    });

    it("lets only one of two concurrent NOT_CHECKED -> CHECKING transitions win", async () => {
        const _id = new Types.ObjectId();
        await DeviceModel.collection.insertOne({
            _id,
            device_code: `n3a_devstatus_${_id}`,
            device_name: `n3a_devstatus_name_${_id}`,
            status: DeviceStatus.NOT_CHECKED,
        });

        const results = await Promise.all([
            crud.updateDeviceStatus(
                _id.toString(),
                DeviceStatus.CHECKING,
                null,
                undefined,
                DeviceStatus.NOT_CHECKED
            ),
            crud.updateDeviceStatus(
                _id.toString(),
                DeviceStatus.CHECKING,
                null,
                undefined,
                DeviceStatus.NOT_CHECKED
            ),
        ]);

        const wins = results.filter(Boolean).length;
        expect(wins).toBe(1);

        const after = await DeviceModel.collection.findOne({ _id });
        expect(after?.status).toBe(DeviceStatus.CHECKING);
    });

    it("is a no-op when the device is no longer in the expected status", async () => {
        const _id = new Types.ObjectId();
        await DeviceModel.collection.insertOne({
            _id,
            device_code: `n3a_devstatus_${_id}`,
            device_name: `n3a_devstatus_name_${_id}`,
            status: DeviceStatus.ACTIVE,
        });

        const result = await crud.updateDeviceStatus(
            _id.toString(),
            DeviceStatus.CHECKING,
            null,
            undefined,
            DeviceStatus.NOT_CHECKED
        );

        expect(result).toBeNull();
        const after = await DeviceModel.collection.findOne({ _id });
        expect(after?.status).toBe(DeviceStatus.ACTIVE);
    });
});
