import { Types } from "mongoose";
import { z } from "zod";

import ConflictError from "../../../errors/conflict.error";
import NotFoundError from "../../../errors/not-found.error";
import { buildSearchFilter, buildSortQuery } from "../../../utils/util";
import { TestListRepository } from "../../category-management/repositories/test-list.repository";
import { DeviceRepository } from "../../device-management/repositories/device.repository";
import { SampleRepository } from "../repositories/sample.repository";
import { SampleTypeRepository } from "../repositories/sample-type.repository";
import {
    CreateSampleTypeSchema,
    FindSampleTypeQuerySchema,
    UpdateSampleTypeSchema,
} from "../validations/sample-type.validation";

const SAMPLE_TYPE_SORT_FIELDS = [
    "sample_type_code",
    "type_name",
    "storage_conditions",
    "created_at",
    "updated_at",
] as const;

export class SampleTypeService {
    private readonly sampleTypeRepository: SampleTypeRepository;
    private readonly testListRepository: TestListRepository;
    private readonly deviceRepository: DeviceRepository;
    private readonly sampleRepository: SampleRepository;

    constructor() {
        this.sampleTypeRepository = new SampleTypeRepository();
        this.testListRepository = new TestListRepository();
        this.deviceRepository = new DeviceRepository();
        this.sampleRepository = new SampleRepository();
    }

    private validateUniqueSampleType = async (
        data: Partial<z.infer<typeof CreateSampleTypeSchema>>,
        currentId?: string
    ) => {
        if (data.sample_type_code) {
            const existingCode =
                await this.sampleTypeRepository.findSampleTypeByCode(
                    data.sample_type_code
                );

            if (
                existingCode &&
                (!currentId ||
                    (existingCode as any)._id.toString() !== currentId)
            ) {
                throw new ConflictError("Ma mau xet nghiem da ton tai");
            }
        }

        if (data.type_name) {
            const existingName = await this.sampleTypeRepository.find({
                type_name: data.type_name,
            });

            if (
                existingName &&
                (!currentId ||
                    (existingName as any)._id.toString() !== currentId)
            ) {
                throw new ConflictError("Ten mau xet nghiem da ton tai");
            }
        }
    };

    listAllSampleTypes = async (
        query: z.infer<typeof FindSampleTypeQuerySchema>
    ) => {
        const { search, sort, page, limit } = query;
        const filter = buildSearchFilter(search, [
            "sample_type_code",
            "type_name",
        ]);
        const sortOptions = buildSortQuery(sort, SAMPLE_TYPE_SORT_FIELDS);

        const total = await this.sampleTypeRepository.count(filter);
        const sampleTypes = await this.sampleTypeRepository.findAll(
            filter,
            sortOptions,
            page,
            limit
        );

        return { total, sampleTypes };
    };

    getSampleTypeById = async (id: string) => {
        const sampleType = await this.sampleTypeRepository.findById(id);
        if (!sampleType) {
            throw new NotFoundError("Khong tim thay mau xet nghiem");
        }
        return sampleType;
    };

    createSampleType = async (
        userId: string,
        data: z.infer<typeof CreateSampleTypeSchema>
    ) => {
        await this.validateUniqueSampleType(data);

        await this.sampleTypeRepository.create({
            ...data,
            created_by: new Types.ObjectId(userId),
        });
    };

    updateSampleTypeById = async (
        userId: string,
        id: string,
        data: z.infer<typeof UpdateSampleTypeSchema>
    ) => {
        const existingSampleType = await this.sampleTypeRepository.findById(id);

        if (!existingSampleType) {
            throw new NotFoundError("Khong tim thay mau xet nghiem");
        }

        await this.validateUniqueSampleType(data, id);

        const sampleType = await this.sampleTypeRepository.updateById(id, {
            ...data,
            updated_by: new Types.ObjectId(userId),
        });

        if (!sampleType) {
            throw new NotFoundError("Khong tim thay mau xet nghiem");
        }
    };

    deleteSampleTypeById = async (id: string) => {
        const testList = await this.testListRepository.findBySampleType(id);

        if (testList) {
            throw new ConflictError(
                "Khong the xoa mau xet nghiem nay vi dang duoc su dung boi danh muc xet nghiem"
            );
        }

        const device = await this.deviceRepository.findBySampleType(id);

        if (device) {
            throw new ConflictError(
                "Khong the xoa mau xet nghiem nay vi dang duoc su dung boi thiet bi"
            );
        }

        const sampleCount = await this.sampleRepository.count({
            sample_type: new Types.ObjectId(id),
        });

        if (sampleCount > 0) {
            throw new ConflictError(
                "Khong the xoa mau xet nghiem nay vi da co mau benh pham tham chieu"
            );
        }

        const sampleType = await this.sampleTypeRepository.deleteById(id);

        if (sampleType.deletedCount === 0) {
            throw new NotFoundError("Khong tim thay mau xet nghiem");
        }
    };
}
