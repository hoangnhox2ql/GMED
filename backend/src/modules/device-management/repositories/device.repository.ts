import {
    ClientSession,
    Document,
    FilterQuery,
    PopulateOptions,
    Query,
    Types,
    UpdateQuery,
} from "mongoose";
import { IDevice } from "../interfaces/device.interface";
import { DeviceModel } from "../models/device.model";
import { BaseRepository } from "../../../repositories/base.repository";
import { IWorkstation } from "../interfaces/workstation.interface";
import { ISampleType } from "../../sample-management/interfaces/sample-type.interface";
import { IDeviceTestIndex } from "../interfaces/device-test-index.interface";
import { ITestIndex } from "../../test-index/interfaces/test-index.interface";

export class DeviceRepository extends BaseRepository<IDevice> {
    constructor() {
        super(DeviceModel);
    }

    findAll(
        filter?: FilterQuery<IDevice>,
        sort?: Record<string, 1 | -1>,
        page?: number,
        limit?: number
    ) {
        return super
            .findAll(filter, sort || {
                created_at: -1,
            }, page, limit)
            .populate({
                path: "workstation",
                select: "name workstation_link",
            })
            .populate({
                path: "sample_type",
                select: "sample_type_code type_name storage_conditions",
            })
            .populate({
                path: "device_test_indexes.test_index",
                select: "test_index_code index_name alias",
            });
    }

    findExtendedDeviceById(id: string) {
        return DeviceModel.findById(id)
            .populate<{
                workstation: IWorkstation;
            }>("workstation")
            .populate<{ sample_type: ISampleType }>("sample_type")
            .populate<{
                device_test_indexes: Omit<IDeviceTestIndex, "test_index"> &
                    { test_index: ITestIndex }[];
            }>("device_test_indexes.test_index");
    }

    findExtendedDeviceByDeviceCode(device_code: string) {
        return DeviceModel.findOne({ device_code })
            .populate<{
                workstation: IWorkstation;
            }>("workstation")
            .populate<{ sample_type: ISampleType }>("sample_type")
            .populate<{
                device_test_indexes: Omit<IDeviceTestIndex, "test_index"> &
                    { test_index: ITestIndex }[];
            }>("device_test_indexes.test_index");
    }

    findDeviceByCode(device_code: string) {
        return DeviceModel.findOne({ device_code });
    }

    findDeviceByName(device_name: string) {
        return DeviceModel.findOne({ device_name });
    }

    findDeviceByTcpIp(ip_address: string, port: number) {
        return DeviceModel.findOne({
            $or: [
                {
                    "technical_link.tcp_server.ip_address": ip_address,
                    "technical_link.tcp_server.port": port,
                },
                {
                    "technical_link.tcp_client.ip_address": ip_address,
                    "technical_link.tcp_client.port": port,
                },
            ],
        });
    }

    updateDeviceByCode(
        device_code: string,
        update: UpdateQuery<IDevice>,
        session?: ClientSession
    ) {
        return DeviceModel.findOneAndUpdate({ device_code }, update, {
            new: true,
            session,
        }).exec();
    }

    findDeviceByIdAndTestIndex(id: string, test_index_id: string) {
        return DeviceModel.findOne({
            _id: id,
            "device_test_indexes.test_index": test_index_id,
        });
    }

    findDeviceByTestIndex(test_index_id: string) {
        return DeviceModel.findOne({
            "device_test_indexes.test_index": test_index_id,
        });
    }

    updateDeviceTestIndex(
        id: string,
        test_index_id: string,
        update: Partial<IDeviceTestIndex>,
        updateBy: string,
        session?: ClientSession
    ) {
        const updateObj: Record<string, any> = {};

        // Tạo đối tượng update với đường dẫn chính xác đến các trường cần cập nhật
        Object.keys(update).forEach((key) => {
            updateObj[`device_test_indexes.$[elem].${key}`] =
                update[key as keyof IDeviceTestIndex];
        });

        return DeviceModel.findOneAndUpdate(
            { _id: id },
            {
                $set: {
                    ...updateObj,
                    updated_by: new Types.ObjectId(updateBy),
                },
            },
            {
                arrayFilters: [{ "elem.test_index": test_index_id }],
                new: true,
                session,
            }
        );
    }

    findBySampleType(sampleTypeId: string) {
        return DeviceModel.findOne({
            sample_type: new Types.ObjectId(sampleTypeId),
        });
    }
}
