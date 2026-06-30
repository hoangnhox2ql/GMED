import mongoose, { ClientSession, Types } from "mongoose";
import { z } from "zod";

import ConflictError from "../../../errors/conflict.error";
import NotFoundError from "../../../errors/not-found.error";
import { TestListModel } from "../../category-management/models/test-list.model";
import { DeviceRepository } from "../../device-management/repositories/device.repository";
import { buildSearchFilter, buildSortQuery } from "../../../utils/util";
import { TestIndexRepository } from "../repositories/test-index.repository";
import {
    CreateTestIndexSchema,
    FindTestIndexQuerySchema,
    UpdateTestIndexSchema,
} from "../validations/test-index.validation";

const TEST_INDEX_SORT_FIELDS = [
    "test_index_code",
    "index_name",
    "alias",
    "created_at",
    "updated_at",
] as const;

type TestIndexUsage = {
    usedByDevice: boolean;
    usedByTestList: boolean;
};

export class TestIndexService {
    private readonly testIndexRepository: TestIndexRepository;
    private readonly deviceRepository: DeviceRepository;

    constructor() {
        this.testIndexRepository = new TestIndexRepository();
        this.deviceRepository = new DeviceRepository();
    }

    private validateUniqueTestIndexCode = async (
        testIndexCode: string,
        currentId?: string
    ) => {
        const existingTestIndex =
            await this.testIndexRepository.findTestIndexByCode(testIndexCode);

        if (
            existingTestIndex &&
            (!currentId ||
                (existingTestIndex as any)._id.toString() !== currentId)
        ) {
            throw new ConflictError("Ma chi so xet nghiem da ton tai");
        }
    };

    private getUsage = async (id: string): Promise<TestIndexUsage> => {
        const testIndexObjectId = new Types.ObjectId(id);
        const [deviceUsingTestIndex, testListUsingTestIndex] =
            await Promise.all([
                this.deviceRepository.findDeviceByTestIndex(id),
                TestListModel.exists({
                    "test_indices.test_index_id": testIndexObjectId,
                }),
            ]);

        return {
            usedByDevice: !!deviceUsingTestIndex,
            usedByTestList: !!testListUsingTestIndex,
        };
    };

    private syncTestListIndexName = async (
        testIndexId: string,
        indexName: string,
        userId: string,
        session: ClientSession
    ) => {
        const testIndexObjectId = new Types.ObjectId(testIndexId);
        await TestListModel.updateMany(
            { "test_indices.test_index_id": testIndexObjectId },
            {
                $set: {
                    "test_indices.$[elem].index_name": indexName,
                    updated_by: new Types.ObjectId(userId),
                },
            },
            {
                arrayFilters: [{ "elem.test_index_id": testIndexObjectId }],
                session,
                runValidators: true,
                context: "query",
            }
        );
    };

    private compactUpdateData = (
        data: z.infer<typeof UpdateTestIndexSchema>
    ) => {
        return Object.fromEntries(
            Object.entries(data).filter(([, value]) => value !== undefined)
        );
    };

    listAllTestIndices = async (
        query: z.infer<typeof FindTestIndexQuerySchema>
    ) => {
        const { search, sort, page, limit } = query;
        const filter = buildSearchFilter(search, [
            "test_index_code",
            "index_name",
            "alias",
        ]);

        const sortOptions = buildSortQuery(sort, TEST_INDEX_SORT_FIELDS);

        const total = await this.testIndexRepository.count(filter);

        const testIndices = await this.testIndexRepository.findAll(
            filter,
            sortOptions,
            page,
            limit
        );

        return { total, testIndices };
    };

    getTestIndexById = async (id: string) => {
        const testIndex = await this.testIndexRepository.findById(id);
        if (!testIndex) {
            throw new NotFoundError("Khong tim thay chi so xet nghiem");
        }
        return testIndex;
    };

    createTestIndex = async (
        userId: string,
        data: z.infer<typeof CreateTestIndexSchema>
    ) => {
        await this.validateUniqueTestIndexCode(data.test_index_code);

        await this.testIndexRepository.create({
            ...data,
            created_by: new Types.ObjectId(userId),
        });
    };

    updateTestIndexById = async (
        userId: string,
        id: string,
        data: z.infer<typeof UpdateTestIndexSchema>
    ) => {
        const existingTestIndex = await this.testIndexRepository.findById(id);

        if (!existingTestIndex) {
            throw new NotFoundError("Khong tim thay chi so xet nghiem");
        }

        const codeChanged =
            data.test_index_code !== undefined &&
            data.test_index_code !== existingTestIndex.test_index_code;
        const nameChanged =
            data.index_name !== undefined &&
            data.index_name !== existingTestIndex.index_name;

        if (codeChanged) {
            await this.validateUniqueTestIndexCode(data.test_index_code!, id);
            const usage = await this.getUsage(id);
            if (usage.usedByDevice || usage.usedByTestList) {
                throw new ConflictError(
                    "Khong the doi ma chi so xet nghiem vi dang duoc su dung"
                );
            }
        }

        const session = await mongoose.startSession();
        session.startTransaction();

        try {
            const updateData = this.compactUpdateData(data);
            const testIndex = await this.testIndexRepository.updateById(
                id,
                {
                    ...updateData,
                    updated_by: new Types.ObjectId(userId),
                },
                session
            );

            if (!testIndex) {
                throw new NotFoundError("Khong tim thay chi so xet nghiem");
            }

            if (nameChanged) {
                await this.syncTestListIndexName(
                    id,
                    data.index_name!,
                    userId,
                    session
                );
            }

            await session.commitTransaction();
        } catch (error) {
            await session.abortTransaction();
            throw error;
        } finally {
            session.endSession();
        }
    };

    deleteTestIndexById = async (id: string) => {
        const usage = await this.getUsage(id);

        if (usage.usedByDevice) {
            throw new ConflictError(
                "Khong the xoa chi so xet nghiem vi dang duoc su dung boi thiet bi"
            );
        }

        if (usage.usedByTestList) {
            throw new ConflictError(
                "Khong the xoa chi so xet nghiem vi dang duoc su dung boi dich vu xet nghiem"
            );
        }

        const testIndex = await this.testIndexRepository.deleteById(id);

        if (testIndex.deletedCount === 0) {
            throw new NotFoundError("Khong tim thay chi so xet nghiem");
        }
    };
}
