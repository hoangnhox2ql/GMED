import { Types } from "mongoose";

import { KeyStatus } from "../../../modules/device-management/enums/key.enum";
import { WorkstationStatus } from "../../../modules/device-management/enums/workstation.enum";
import { DeviceModel } from "../../../modules/device-management/models/device.model";
import { KeyModel } from "../../../modules/device-management/models/key.model";
import { WorkstationModel } from "../../../modules/device-management/models/workstation.model";
import { SampleTypeModel } from "../../../modules/sample-management/models/sample-type.model";

export const createDeviceFixture = async (
    runId: string,
    createdBy: Types.ObjectId,
    status: number
) => {
    const sampleType = await SampleTypeModel.create({
        sample_type_code: `${runId}_DEVICE_${status}_SERUM`,
        type_name: `${runId} device ${status} serum`,
        storage_conditions: "2-8C",
        created_by: createdBy,
    });

    const key = await KeyModel.create({
        key_value: `${runId}_device_key_${status}`,
        status: KeyStatus.USED,
        created_by: createdBy,
    });

    const workstation = await WorkstationModel.create({
        name: `${runId}_device_workstation_${status}`,
        workstation_link: `http://127.0.0.1:${19090 + status}`,
        status: WorkstationStatus.ACTIVE,
        key: key._id,
        created_by: createdBy,
    });

    const device = await DeviceModel.create({
        device_code: `${runId}_DEVICE_${status}`,
        device_protocol: "tcp_server",
        device_name: `${runId} device ${status}`,
        status,
        sample_type: sampleType._id,
        workstation: workstation._id,
        technical_link: {
            tcp_server: {
                ip_address: "127.0.0.1",
                port: 5050 + status,
            },
        },
        created_by: createdBy,
    });

    return { sampleType, key, workstation, device };
};
