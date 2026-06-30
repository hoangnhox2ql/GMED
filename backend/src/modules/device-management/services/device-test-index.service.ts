import { z } from "zod";
import { Types } from "mongoose";

import NotFoundError from "../../../errors/not-found.error";
import ConflictError from "../../../errors/conflict.error";
import { escapeRegExp, buildSortQuery } from "../../../utils/util";

import { DeviceRepository } from "../repositories/device.repository";
import { DeviceValidationService } from "./device-validation.service";
import { DeviceModel } from "../models/device.model";
import { TestIndexModel } from "../../test-index/models/test-index.model";
import { SampleModel } from "../../sample-management/models/sample.model";
import { DeviceStatus } from "../enums/device.enum";

import {
    CreateDeviceTestIndexSchema,
    FindDeviceTestIndexQuerySchema,
    UpdateDeviceTestIndexSchema,
} from "../validations/device-test-index.validation";

const DEVICE_TEST_INDEX_SORT_FIELDS = [
    "device_test_index",
    "device_unit",
    "convert_to",
    "status",
    "test_index.test_index_code",
    "test_index.index_name",
] as const;

export class DeviceTestIndexService {
    private readonly deviceRepository: DeviceRepository;
    private readonly validationService: DeviceValidationService;

    constructor() {
        this.deviceRepository = new DeviceRepository();
        this.validationService = new DeviceValidationService();
    }

    private async ensureDeviceMappingMutable(deviceId: string) {
        const device = await DeviceModel.findById(deviceId).lean();
        if (!device) {
            throw new NotFoundError("Thiết bị không tồn tại");
        }

        if (
            device.status === DeviceStatus.ACTIVE ||
            device.status === DeviceStatus.CHECKING
        ) {
            throw new ConflictError(
                "Không thể sửa mapping khi thiết bị đang hoạt động hoặc đang kiểm tra"
            );
        }

        const isUsedByPendingSample = await SampleModel.exists({
            devices: new Types.ObjectId(deviceId),
            $or: [{ test_result: { $exists: false } }, { test_result: null }],
        });

        if (isUsedByPendingSample) {
            throw new ConflictError(
                "Không thể sửa mapping khi thiết bị đang được gán vào mẫu"
            );
        }

        return device;
    }

    async listDeviceTestIndices(
        deviceId: string,
        params: z.infer<typeof FindDeviceTestIndexQuerySchema>
    ) {
        const { page = 1, limit = 10, search, sort } = params;

        // Validate device exists
        await this.validationService.validateDeviceExists(deviceId);

        const pipeline: any[] = [
            { $match: { _id: new Types.ObjectId(deviceId) } },
            { $unwind: "$device_test_indexes" },
            {
                $lookup: {
                    from: TestIndexModel.collection.name,
                    localField: "device_test_indexes.test_index",
                    foreignField: "_id",
                    as: "test_index_info",
                },
            },
            {
                $unwind: {
                    path: "$test_index_info",
                    preserveNullAndEmptyArrays: false,
                },
            },
        ];

        // Search filter on test_index_code, index_name, or device_test_index
        if (search && search.trim()) {
            const escapedSearch = escapeRegExp(search.trim());
            pipeline.push({
                $match: {
                    $or: [
                        { "test_index_info.test_index_code": { $regex: escapedSearch, $options: "i" } },
                        { "test_index_info.index_name": { $regex: escapedSearch, $options: "i" } },
                        { "device_test_indexes.device_test_index": { $regex: escapedSearch, $options: "i" } },
                    ],
                },
            });
        }

        // Count total before pagination
        const countPipeline = [...pipeline, { $count: "total" }];
        const countResult = await DeviceModel.aggregate(countPipeline);
        const total: number = countResult[0]?.total ?? 0;

        // Shape output
        const projectStage = {
            $project: {
                _id: 0,
                device_test_index: "$device_test_indexes.device_test_index",
                device_unit: "$device_test_indexes.device_unit",
                convert_to: "$device_test_indexes.convert_to",
                status: "$device_test_indexes.status",
                test_index: {
                    _id: "$test_index_info._id",
                    test_index_code: "$test_index_info.test_index_code",
                    index_name: "$test_index_info.index_name",
                    unit: "$test_index_info.unit",
                    updated_at: "$test_index_info.updated_at",
                },
            },
        };

        pipeline.push(projectStage);
        const sortOptions = buildSortQuery(sort, DEVICE_TEST_INDEX_SORT_FIELDS);
        if (sortOptions) {
            pipeline.push({ $sort: sortOptions });
        }
        pipeline.push({ $skip: (page - 1) * limit });
        pipeline.push({ $limit: limit });

        const data = await DeviceModel.aggregate(pipeline);

        return { total, data };
    }

    async createDeviceTestIndex(
        userId: string,
        device_id: string,
        data: z.infer<typeof CreateDeviceTestIndexSchema>
    ) {
        await this.ensureDeviceMappingMutable(device_id);

        // Validate test index exists
        await this.validationService.validateTestIndexExists(data.test_index);

        const duplicateMapping = await DeviceModel.exists({
            _id: new Types.ObjectId(device_id),
            $or: [
                {
                    "device_test_indexes.test_index": new Types.ObjectId(
                        data.test_index
                    ),
                },
                {
                    "device_test_indexes.device_test_index":
                        data.device_test_index,
                },
            ],
        });

        if (duplicateMapping) {
            throw new ConflictError("Mapping chỉ số trên thiết bị đã tồn tại");
        }

        const device = await this.deviceRepository.updateById(device_id, {
            $push: {
                device_test_indexes: {
                    ...data,
                    test_index: new Types.ObjectId(data.test_index),
                },
            },
            updated_by: new Types.ObjectId(userId),
        });

        return device;
    }

    async updateDeviceTestIndex(
        userId: string,
        deviceId: string,
        testIndexId: string,
        data: z.infer<typeof UpdateDeviceTestIndexSchema>
    ) {
        await this.ensureDeviceMappingMutable(deviceId);

        // Validate test index exists
        await this.validationService.validateTestIndexExists(testIndexId);

        const mappingExists = await DeviceModel.exists({
            _id: new Types.ObjectId(deviceId),
            "device_test_indexes.test_index": new Types.ObjectId(testIndexId),
        });
        if (!mappingExists) {
            throw new NotFoundError("Mapping chỉ số trên thiết bị không tồn tại");
        }

        if (data.device_test_index) {
            const duplicateDeviceTestIndex = await DeviceModel.exists({
                _id: new Types.ObjectId(deviceId),
                device_test_indexes: {
                    $elemMatch: {
                        device_test_index: data.device_test_index,
                        test_index: { $ne: new Types.ObjectId(testIndexId) },
                    },
                },
            });

            if (duplicateDeviceTestIndex) {
                throw new ConflictError(
                    "Mã chỉ số trên thiết bị đã tồn tại trong thiết bị này"
                );
            }
        }

        const updateObj: Record<string, any> = {};
        Object.entries(data).forEach(([key, value]) => {
            if (value !== undefined) {
                updateObj[`device_test_indexes.$.${key}`] = value;
            }
        });

        const device = await DeviceModel.findOneAndUpdate(
            {
                _id: new Types.ObjectId(deviceId),
                "device_test_indexes.test_index": new Types.ObjectId(
                    testIndexId
                ),
            },
            {
                $set: {
                    ...updateObj,
                    updated_by: new Types.ObjectId(userId),
                },
            },
            { new: true, runValidators: true }
        );

        if (!device) {
            throw new NotFoundError("Mapping chỉ số trên thiết bị không tồn tại");
        }

        return device;
    }

    async deleteDeviceTestIndex(deviceId: string, testIndexId: string) {
        await this.ensureDeviceMappingMutable(deviceId);

        const device = await DeviceModel.findOneAndUpdate(
            {
                _id: new Types.ObjectId(deviceId),
                "device_test_indexes.test_index": new Types.ObjectId(
                    testIndexId
                ),
            },
            {
                $pull: {
                    device_test_indexes: {
                        test_index: new Types.ObjectId(testIndexId),
                    },
                },
            },
            { new: true, runValidators: true }
        );

        if (!device) {
            throw new NotFoundError("Thiết bị không tồn tại");
        }

        return device;
    }
}
