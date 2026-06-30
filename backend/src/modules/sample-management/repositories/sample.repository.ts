import { ClientSession, Types, UpdateQuery } from "mongoose";
import { IDevice } from "../../device-management/interfaces/device.interface";
import { ISample } from "../interfaces/sample.interface";
import { SampleModel } from "../models/sample.model";
import { BaseRepository } from "../../../repositories/base.repository";
import { ITestIndex } from "../../test-index/interfaces/test-index.interface";
import { IDeviceTestIndex } from "../../device-management/interfaces/device-test-index.interface";

interface IDeviceTestIndexPopulated
    extends Omit<IDeviceTestIndex, "test_index"> {
    _id: Types.ObjectId;
    test_index: ITestIndex;
}

interface IDevicePopulated extends Omit<IDevice, "device_test_indexes"> {
    _id: Types.ObjectId;
    device_test_indexes: IDeviceTestIndexPopulated[];
}

interface ISamplePopulated extends Omit<ISample, "devices"> {
    _id: Types.ObjectId;
    devices: IDevicePopulated[];
}

export class SampleRepository extends BaseRepository<ISample> {
    constructor() {
        super(SampleModel);
    }

    findSampleByCodeWithDevice = async (sample_code: string) => {
        return await SampleModel.findOne({ sample_code })
            .populate({
                path: "devices",
                populate: {
                    path: "device_test_indexes.test_index",
                },
            })
            .lean<ISamplePopulated>()
            .exec();
    };

    updateSampleByCode = async (
        sample_code: string,
        data: UpdateQuery<ISample>,
        session?: ClientSession
    ) => {
        return SampleModel.findOneAndUpdate({ sample_code }, data, {
            new: true,
            session,
        });
    };

    getDeviceUsageStats = async (startDate?: Date, endDate?: Date) => {
        // Xây dựng điều kiện lọc theo thời gian nếu có
        const dateFilter: any = {};
        if (startDate) {
            dateFilter.$gte = startDate;
        }
        if (endDate) {
            dateFilter.$lte = endDate;
        }

        // Tạo match stage dựa trên điều kiện thời gian
        const matchStage =
            Object.keys(dateFilter).length > 0
                ? { $match: { updated_at: dateFilter } }
                : { $match: {} };

        // Chỉ lấy các sample đã được gán thiết bị (phân tích)
        const deviceMatchStage = {
            $match: {
                devices: { $exists: true, $not: { $size: 0 } },
            },
        };

        return SampleModel.aggregate([
            // 1. Lọc các sample theo thời gian nếu có
            matchStage,

            // 2. Lọc sample đã được phân tích (có thiết bị)
            deviceMatchStage,

            // 3. Giải nén mảng devices
            { $unwind: "$devices" },

            // 4. Lookup thông tin thiết bị
            {
                $lookup: {
                    from: "devices",
                    localField: "devices",
                    foreignField: "_id",
                    as: "deviceInfo",
                },
            },

            // 5. Giải nén kết quả lookup
            { $unwind: "$deviceInfo" },

            // 6. Nhóm theo device_code và device_name (không chia period)
            {
                $group: {
                    _id: {
                        device_code: "$deviceInfo.device_code",
                        device_name: "$deviceInfo.device_name",
                    },
                    count: { $sum: 1 },
                },
            },

            // 7. Định dạng lại kết quả
            {
                $project: {
                    _id: 0,
                    device_code: "$_id.device_code",
                    device_name: "$_id.device_name",
                    count: 1,
                },
            },

            // 8. Sắp xếp theo device_code (tuỳ chọn)
            { $sort: { device_code: 1 } },
        ]);
    };
}
