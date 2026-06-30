import { Types } from "mongoose";
import { z } from "zod";

import ConflictError from "../../../errors/conflict.error";
import NotFoundError from "../../../errors/not-found.error";
import { buildSearchFilter, buildSortQuery } from "../../../utils/util";
import { TestListRepository } from "../repositories/test-list.repository";
import { TestCatalogueRepository } from "../repositories/test-catalogue.repository";
import {
    CreateTestCatalogueSchema,
    FindTestCatalogueQuerySchema,
    UpdateTestCatalogueSchema,
} from "../validations/test-catalogue.validation";

const TEST_CATALOGUE_SORT_FIELDS = [
    "test_catalogue_code",
    "test_catalogue_name",
    "status",
    "created_at",
    "updated_at",
] as const;

export class TestCatalogueService {
    private readonly testCatalogueRepository: TestCatalogueRepository;
    private readonly testListRepository: TestListRepository;

    constructor() {
        this.testCatalogueRepository = new TestCatalogueRepository();
        this.testListRepository = new TestListRepository();
    }

    listAllTestCatalogues = async (
        query: z.infer<typeof FindTestCatalogueQuerySchema>
    ) => {
        const { search, sort, page, limit, status } = query;
        const filter = buildSearchFilter(
            search,
            ["test_catalogue_code", "test_catalogue_name"],
            { status }
        );

        const sortOptions = buildSortQuery(sort, TEST_CATALOGUE_SORT_FIELDS);

        const total = await this.testCatalogueRepository.count(filter);

        const testCatalogues = await this.testCatalogueRepository.findAll(
            filter,
            sortOptions,
            page,
            limit
        );

        return { total, testCatalogues };
    };

    getTestCatalogueById = async (id: string) => {
        const testCatalogue = await this.testCatalogueRepository.findById(id);
        if (!testCatalogue) {
            throw new NotFoundError("Khong tim thay danh muc dich vu");
        }
        return testCatalogue;
    };

    createTestCatalogue = async (
        userId: string,
        data: z.infer<typeof CreateTestCatalogueSchema>
    ) => {
        if (data.test_catalogue_code) {
            const isExist = await this.testCatalogueRepository.find({
                test_catalogue_code: data.test_catalogue_code,
            });

            if (isExist) {
                throw new ConflictError("Ma danh muc dich vu da ton tai");
            }
        }

        await this.testCatalogueRepository.create({
            ...data,
            created_by: new Types.ObjectId(userId),
        });
    };

    updateTestCatalogueById = async (
        userId: string,
        testCatalogueId: string,
        data: z.infer<typeof UpdateTestCatalogueSchema>
    ) => {
        if (data.test_catalogue_code) {
            const existingCatalogue = await this.testCatalogueRepository.find({
                test_catalogue_code: data.test_catalogue_code,
            });

            if (
                existingCatalogue &&
                (existingCatalogue as any)._id.toString() !== testCatalogueId
            ) {
                throw new ConflictError("Ma danh muc dich vu da ton tai");
            }
        }

        const testCatalogue = await this.testCatalogueRepository.updateById(
            testCatalogueId,
            {
                ...data,
                updated_by: new Types.ObjectId(userId),
            }
        );

        if (!testCatalogue) {
            throw new NotFoundError("Khong tim thay danh muc dich vu");
        }
    };

    deleteTestCatalogueById = async (testCatalogueId: string) => {
        const usedByTestList =
            await this.testListRepository.existsByCatalogueId(testCatalogueId);
        if (usedByTestList) {
            throw new ConflictError(
                "Khong the xoa danh muc dich vu vi dang duoc su dung boi dich vu xet nghiem"
            );
        }

        const testCatalogue = await this.testCatalogueRepository.deleteById(
            testCatalogueId
        );

        if (testCatalogue.deletedCount === 0) {
            throw new NotFoundError("Khong tim thay danh muc dich vu");
        }
    };
}
