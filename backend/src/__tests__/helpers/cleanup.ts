import fs from "fs";
import { Types } from "mongoose";

import { TokenBlocklistModel } from "../../models/token-blocklist.model";
import { TestCatalogueModel } from "../../modules/category-management/models/test-catalogue.model";
import { TestListModel } from "../../modules/category-management/models/test-list.model";
import { DeviceModel } from "../../modules/device-management/models/device.model";
import { KeyModel } from "../../modules/device-management/models/key.model";
import { WorkstationModel } from "../../modules/device-management/models/workstation.model";
import { SampleModel } from "../../modules/sample-management/models/sample.model";
import { SampleTypeModel } from "../../modules/sample-management/models/sample-type.model";
import { AccessHistoryModel } from "../../modules/system-management/models/access-history.model";
import { PermissionModel } from "../../modules/system-management/models/permission.model";
import { RoleModel } from "../../modules/system-management/models/role.model";
import { SystemConfigModel } from "../../modules/system-management/models/system-config.model";
import { UserModel } from "../../modules/system-management/models/user.model";
import { TestIndexModel } from "../../modules/test-index/models/test-index.model";
import { PatientModel } from "../../modules/test-request-management/models/patient.model";
import { TestRequestModel } from "../../modules/test-request-management/models/test-request.model";

export type CleanupOptions = {
    createdUserIds?: Iterable<string>;
    filePaths?: string[];
};

export const cleanupByRunId = async (
    runId: string,
    options: CleanupOptions = {}
) => {
    const trackedUserIds = Array.from(options.createdUserIds ?? [])
        .filter((id) => Types.ObjectId.isValid(id))
        .map((id) => new Types.ObjectId(id));

    await Promise.all([
        TestRequestModel.deleteMany({
            "patient_infor.patient_name": new RegExp(`^${runId}`),
        }),
        SampleModel.deleteMany({
            $or: [
                { created_by: { $in: trackedUserIds } },
                { sample_code: new RegExp(`^${runId}`) },
            ],
        }),
        PatientModel.deleteMany({
            $or: [
                { patient_name: new RegExp(`^${runId}`) },
                { patient_code: new RegExp(`^${runId}`) },
            ],
        }),
        DeviceModel.deleteMany({
            $or: [
                { device_code: new RegExp(`^${runId}`) },
                { device_name: new RegExp(`^${runId}`) },
            ],
        }),
        WorkstationModel.deleteMany({ name: new RegExp(`^${runId}`) }),
        KeyModel.deleteMany({
            $or: [
                { key_value: new RegExp(`^${runId}`) },
                { created_by: { $in: trackedUserIds } },
            ],
        }),
        TestListModel.deleteMany({ test_list_name: new RegExp(`^${runId}`) }),
        TestCatalogueModel.deleteMany({
            test_catalogue_name: new RegExp(`^${runId}`),
        }),
        TestIndexModel.deleteMany({ test_index_code: new RegExp(`^${runId}`) }),
        SampleTypeModel.deleteMany({
            $or: [
                { sample_type_code: new RegExp(`^${runId}`) },
                { type_name: new RegExp(`^${runId}`) },
            ],
        }),
        AccessHistoryModel.deleteMany({ username: new RegExp(`^${runId}`) }),
        TokenBlocklistModel.deleteMany({ userId: { $in: trackedUserIds } }),
        PermissionModel.deleteMany({ name: new RegExp(`^${runId}`) }),
        RoleModel.deleteMany({ name: new RegExp(`^${runId}`) }),
        UserModel.deleteMany({ username: new RegExp(`^${runId}`) }),
        SystemConfigModel.deleteMany({ key: new RegExp(`^${runId}`) }),
    ]);

    for (const filePath of options.filePaths ?? []) {
        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
        }
    }
};
