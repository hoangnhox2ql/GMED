import mongoose, { ClientSession, Types, UpdateQuery } from "mongoose";
import { z } from "zod";

import BadRequestError from "../../../errors/bad-request.error";
import ConflictError from "../../../errors/conflict.error";
import NotFoundError from "../../../errors/not-found.error";
import { buildSearchFilter, buildSortQuery } from "../../../utils/util";
import { SampleTypeRepository } from "../../sample-management/repositories/sample-type.repository";
import { TestIndexRepository } from "../../test-index/repositories/test-index.repository";
import { TestRequestRepository } from "../../test-request-management/repositories/test-request.repository";
import { ITestList } from "../interfaces/test-list.interface";
import { TestCatalogueRepository } from "../repositories/test-catalogue.repository";
import { TestListRepository } from "../repositories/test-list.repository";
import {
    CreateTestListSchema,
    FindTestListQuerySchema,
    UpdateTestListSchema,
} from "../validations/test-list.validation";

const TEST_LIST_SORT_FIELDS = [
    "test_list_code",
    "test_list_name",
    "status",
    "created_at",
    "updated_at",
] as const;

type TestIndexInput = z.infer<typeof CreateTestListSchema>["test_indices"][number];

export class TestListService {
    private readonly testListRepository: TestListRepository;
    private readonly sampleTypeRepository: SampleTypeRepository;
    private readonly testCatalogueRepository: TestCatalogueRepository;
    private readonly testIndexRepository: TestIndexRepository;
    private readonly testRequestRepository: TestRequestRepository;

    constructor() {
        this.testListRepository = new TestListRepository();
        this.sampleTypeRepository = new SampleTypeRepository();
        this.testCatalogueRepository = new TestCatalogueRepository();
        this.testIndexRepository = new TestIndexRepository();
        this.testRequestRepository = new TestRequestRepository();
    }

    private validateSampleType = async (sampleTypeId?: string) => {
        if (!sampleTypeId) {
            return undefined;
        }

        const sampleType = await this.sampleTypeRepository.findById(sampleTypeId);
        if (!sampleType) {
            throw new NotFoundError("Khong tim thay mau xet nghiem");
        }

        return sampleType;
    };

    private validateTestCatalogues = async (catalogueIds: string[]) => {
        const uniqueCatalogueIds = [...new Set(catalogueIds)];
        const testCatalogues =
            await this.testCatalogueRepository.findByIds(uniqueCatalogueIds);

        if (testCatalogues.length !== uniqueCatalogueIds.length) {
            throw new NotFoundError("Khong tim thay danh muc dich vu");
        }

        return testCatalogues;
    };

    private buildTestIndexDocs = async (
        testIndices: TestIndexInput[] = [],
        defaultRangeAge = "adult"
    ) => {
        if (testIndices.length === 0) {
            return [];
        }

        const uniqueTestIndexIds = [
            ...new Set(testIndices.map((item) => item.test_index_id)),
        ];
        const foundTestIndices = await this.testIndexRepository.findByIds(
            uniqueTestIndexIds
        );

        if (foundTestIndices.length !== uniqueTestIndexIds.length) {
            throw new NotFoundError(
                "Khong tim thay mot so chi so xet nghiem"
            );
        }

        const testIndexById = new Map(
            foundTestIndices.map((item: any) => [item._id.toString(), item])
        );
        const uniqueCombinations = new Set<string>();

        const processed = testIndices.map((item) => {
            const rangeAge = item.range_age || defaultRangeAge;
            const combination = `${item.test_index_id}_${rangeAge}`;

            if (uniqueCombinations.has(combination)) {
                const testIndex = testIndexById.get(item.test_index_id);
                throw new ConflictError(
                    `Chi so xet nghiem ${
                        testIndex?.index_name || "Unknown"
                    } da ton tai voi cung nhom tuoi ${rangeAge}`
                );
            }

            uniqueCombinations.add(combination);

            const testIndex = testIndexById.get(item.test_index_id);
            if (!testIndex) {
                throw new NotFoundError(
                    `Khong tim thay chi so xet nghiem voi ID: ${item.test_index_id}`
                );
            }

            return {
                test_index_id: new Types.ObjectId(item.test_index_id),
                test_index_code: testIndex.test_index_code,
                index_name: testIndex.index_name,
                unit: item.unit || "",
                order: item.order,
                range_age: rangeAge,
                ranges: item.ranges || {},
            };
        });

        return processed.sort((a, b) => a.order - b.order);
    };

    private validateEffectiveSampleType = (
        effectiveSampleTypeId: string | undefined,
        testIndices?: unknown[]
    ) => {
        if (testIndices && testIndices.length > 0 && !effectiveSampleTypeId) {
            throw new BadRequestError(
                "Phai co mau xet nghiem (sample_type) khi co chi so xet nghiem"
            );
        }
    };

    listAllTestLists = async (
        query: z.infer<typeof FindTestListQuerySchema>
    ) => {
        const {
            search,
            sort,
            page,
            limit,
            sample_type,
            test_catalogue,
            status,
        } = query;
        const filter = buildSearchFilter(
            search,
            ["test_list_code", "test_list_name"],
            { sample_type, test_catalogue, status }
        );

        const sortOptions = buildSortQuery(sort, TEST_LIST_SORT_FIELDS);

        const total = await this.testListRepository.count(filter);

        const testLists = await this.testListRepository.findAll(
            filter,
            sortOptions,
            page,
            limit
        );

        return { total, testLists };
    };

    getTestListById = async (id: string) => {
        const testList = await this.testListRepository.findExtendedTestListById(
            id
        );
        if (!testList) {
            throw new NotFoundError("Khong tim thay dich vu xet nghiem");
        }

        return testList;
    };

    createTestList = async (
        userId: string,
        data: z.infer<typeof CreateTestListSchema>
    ) => {
        if (data.test_list_code) {
            const testList = await this.testListRepository.findTestListByCode(
                data.test_list_code
            );

            if (testList) {
                throw new ConflictError("Ma dich vu xet nghiem da ton tai");
            }
        }

        this.validateEffectiveSampleType(data.sample_type, data.test_indices);

        const [sampleType, testCatalogues, testIndices] = await Promise.all([
            this.validateSampleType(data.sample_type),
            this.validateTestCatalogues(data.test_catalogue),
            this.buildTestIndexDocs(data.test_indices),
        ]);

        const session = await mongoose.startSession();
        session.startTransaction();

        try {
            const newTestList =
                await this.testListRepository.createWithTransaction(
                    {
                        ...data,
                        sample_type: sampleType
                            ? (sampleType as any)._id
                            : undefined,
                        test_catalogue: testCatalogues.map(
                            (item: any) => item._id
                        ),
                        test_indices: testIndices,
                        created_by: new Types.ObjectId(userId),
                    },
                    session
                );

            await this.testCatalogueRepository.updateByIds(
                testCatalogues.map((item: any) => item._id.toString()),
                {
                    $addToSet: { test_lists: newTestList[0]._id },
                },
                session
            );

            await session.commitTransaction();
        } catch (error) {
            await session.abortTransaction();
            throw error;
        } finally {
            session.endSession();
        }
    };

    updateTestListById = async (
        userId: string,
        id: string,
        data: z.infer<typeof UpdateTestListSchema>
    ) => {
        const oldTestList = await this.testListRepository.findById(id);

        if (!oldTestList) {
            throw new NotFoundError("Khong tim thay dich vu xet nghiem");
        }

        if (
            data.test_list_code &&
            data.test_list_code !== oldTestList.test_list_code
        ) {
            const existingTestList =
                await this.testListRepository.findTestListByCode(
                    data.test_list_code
                );

            if (
                existingTestList &&
                (existingTestList as any)._id.toString() !== id
            ) {
                throw new ConflictError("Ma dich vu xet nghiem da ton tai");
            }
        }

        const effectiveSampleTypeId =
            data.sample_type || oldTestList.sample_type?.toString();
        this.validateEffectiveSampleType(
            effectiveSampleTypeId,
            data.test_indices
        );

        const sampleType = await this.validateSampleType(data.sample_type);
        const testCatalogues = data.test_catalogue
            ? await this.validateTestCatalogues(data.test_catalogue)
            : undefined;
        const processedTestIndices =
            data.test_indices !== undefined
                ? await this.buildTestIndexDocs(data.test_indices)
                : undefined;

        const setUpdate: Record<string, unknown> = {
            updated_by: new Types.ObjectId(userId),
        };
        const unsetUpdate: Record<string, ""> = {};

        if (data.test_list_code !== undefined) {
            setUpdate.test_list_code = data.test_list_code;
        }
        if (data.test_list_name !== undefined) {
            setUpdate.test_list_name = data.test_list_name;
        }
        if (data.description !== undefined) {
            setUpdate.description = data.description;
        }
        if (data.status !== undefined) {
            setUpdate.status = data.status;
        }
        if (sampleType) {
            setUpdate.sample_type = (sampleType as any)._id;
        }
        if (testCatalogues) {
            setUpdate.test_catalogue = testCatalogues.map(
                (item: any) => item._id
            );
        }
        if (processedTestIndices !== undefined) {
            setUpdate.test_indices = processedTestIndices;
        }
        if (data.far_appointment_days !== undefined) {
            setUpdate.far_appointment_days = data.far_appointment_days;
            unsetUpdate.near_appointment_hours = "";
        }
        if (data.near_appointment_hours !== undefined) {
            setUpdate.near_appointment_hours = data.near_appointment_hours;
            unsetUpdate.far_appointment_days = "";
        }

        const updateQuery: UpdateQuery<ITestList> = {
            $set: setUpdate,
            ...(Object.keys(unsetUpdate).length > 0
                ? { $unset: unsetUpdate }
                : {}),
        };

        const session = await mongoose.startSession();
        session.startTransaction();

        try {
            await this.testListRepository.updateById(id, updateQuery, session);

            if (data.test_catalogue) {
                const oldCatalogueIds = oldTestList.test_catalogue.map((item) =>
                    item.toString()
                );
                const newCatalogueIds = data.test_catalogue;

                const removedCatalogueIds = oldCatalogueIds.filter(
                    (item) => !newCatalogueIds.includes(item)
                );
                const addedCatalogueIds = newCatalogueIds.filter(
                    (item) => !oldCatalogueIds.includes(item)
                );

                await this.updateCatalogueMembership(
                    session,
                    id,
                    removedCatalogueIds,
                    addedCatalogueIds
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

    private updateCatalogueMembership = async (
        session: ClientSession,
        testListId: string,
        removedCatalogueIds: string[],
        addedCatalogueIds: string[]
    ) => {
        if (removedCatalogueIds.length > 0) {
            await this.testCatalogueRepository.updateByIds(
                removedCatalogueIds,
                {
                    $pull: { test_lists: new Types.ObjectId(testListId) },
                },
                session
            );
        }

        if (addedCatalogueIds.length > 0) {
            await this.testCatalogueRepository.updateByIds(
                addedCatalogueIds,
                {
                    $addToSet: { test_lists: new Types.ObjectId(testListId) },
                },
                session
            );
        }
    };

    deleteTestListById = async (id: string) => {
        const testList = await this.testListRepository.findById(id);

        if (!testList) {
            throw new NotFoundError("Khong tim thay dich vu xet nghiem");
        }

        const usedByTestRequest =
            await this.testRequestRepository.existsByTestListId(id);
        if (usedByTestRequest) {
            throw new ConflictError(
                "Khong the xoa dich vu xet nghiem vi dang duoc su dung trong yeu cau xet nghiem"
            );
        }

        const session = await mongoose.startSession();
        session.startTransaction();

        try {
            await this.testCatalogueRepository.updateByIds(
                testList.test_catalogue.map((item) => item.toString()),
                {
                    $pull: { test_lists: new Types.ObjectId(id) },
                },
                session
            );

            await this.testListRepository.deleteById(id, session);

            await session.commitTransaction();
        } catch (error) {
            await session.abortTransaction();
            throw error;
        } finally {
            session.endSession();
        }
    };
}
