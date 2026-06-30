import { Types } from "mongoose";

import ConflictError from "../../../errors/conflict.error";
import { TestListModel } from "../../../modules/category-management/models/test-list.model";
import { TestIndexService } from "../../../modules/test-index/services/test-index.service";

describe("TestIndexService", () => {
    const createServiceWithMocks = () => {
        const service = new TestIndexService();
        const testIndexRepository = {
            count: jest.fn(),
            findAll: jest.fn(),
            findById: jest.fn(),
            findTestIndexByCode: jest.fn(),
            create: jest.fn(),
            updateById: jest.fn(),
            deleteById: jest.fn(),
        };
        const deviceRepository = {
            findDeviceByTestIndex: jest.fn(),
        };

        (service as any).testIndexRepository = testIndexRepository;
        (service as any).deviceRepository = deviceRepository;

        return { service, testIndexRepository, deviceRepository };
    };

    afterEach(() => {
        jest.restoreAllMocks();
        jest.clearAllMocks();
    });

    it("uses an allowlist for test index list sorting", async () => {
        const { service, testIndexRepository } = createServiceWithMocks();
        testIndexRepository.count.mockResolvedValueOnce(0);
        testIndexRepository.findAll.mockResolvedValueOnce([]);

        await service.listAllTestIndices({
            search: "GLU",
            sort: [
                "test_index_code",
                "-index_name",
                "not_allowed",
                "$bad",
                "-updated_at",
            ],
            page: 1,
            limit: 20,
        } as any);

        expect(testIndexRepository.findAll).toHaveBeenCalledWith(
            expect.objectContaining({
                $or: expect.any(Array),
            }),
            {
                test_index_code: 1,
                index_name: -1,
                updated_at: -1,
            },
            1,
            20
        );
    });

    it("rejects duplicate test index codes on create and update", async () => {
        const { service, testIndexRepository } = createServiceWithMocks();
        const currentId = new Types.ObjectId().toString();
        const duplicateId = new Types.ObjectId();

        testIndexRepository.findTestIndexByCode.mockResolvedValueOnce({
            _id: duplicateId,
        });
        await expect(
            service.createTestIndex(new Types.ObjectId().toString(), {
                test_index_code: "GLU",
                index_name: "Glucose",
            } as any)
        ).rejects.toBeInstanceOf(ConflictError);

        testIndexRepository.findById.mockResolvedValueOnce({
            _id: new Types.ObjectId(currentId),
            test_index_code: "OLD_GLU",
            index_name: "Old glucose",
        });
        testIndexRepository.findTestIndexByCode.mockResolvedValueOnce({
            _id: duplicateId,
        });

        await expect(
            service.updateTestIndexById(new Types.ObjectId().toString(), currentId, {
                test_index_code: "GLU",
            } as any)
        ).rejects.toBeInstanceOf(ConflictError);
    });

    it("blocks test index code changes while referenced by a test list", async () => {
        const { service, testIndexRepository, deviceRepository } =
            createServiceWithMocks();
        const testIndexId = new Types.ObjectId().toString();

        testIndexRepository.findById.mockResolvedValueOnce({
            _id: new Types.ObjectId(testIndexId),
            test_index_code: "OLD_GLU",
            index_name: "Old glucose",
        });
        testIndexRepository.findTestIndexByCode.mockResolvedValueOnce(null);
        deviceRepository.findDeviceByTestIndex.mockResolvedValueOnce(null);
        jest.spyOn(TestListModel, "exists").mockResolvedValueOnce({
            _id: new Types.ObjectId(),
        } as any);

        await expect(
            service.updateTestIndexById(new Types.ObjectId().toString(), testIndexId, {
                test_index_code: "NEW_GLU",
            } as any)
        ).rejects.toBeInstanceOf(ConflictError);
    });
});
