const mockUserCollection = {
    collectionName: "users",
    createIndex: jest.fn(),
    indexes: jest.fn(),
};
const mockRoleCollection = {
    collectionName: "roles",
    createIndex: jest.fn(),
    indexes: jest.fn(),
};
const mockPermissionCollection = {
    collectionName: "permissions",
    createIndex: jest.fn(),
    indexes: jest.fn(),
};
const mockAccessHistoryCollection = {
    collectionName: "accesshistories",
    createIndex: jest.fn(),
    indexes: jest.fn(),
};

jest.mock("../../../modules/system-management/models/user.model", () => ({
    UserModel: { collection: mockUserCollection },
}));
jest.mock("../../../modules/system-management/models/role.model", () => ({
    RoleModel: { collection: mockRoleCollection },
}));
jest.mock("../../../modules/system-management/models/permission.model", () => ({
    PermissionModel: { collection: mockPermissionCollection },
}));
jest.mock("../../../modules/system-management/models/access-history.model", () => ({
    AccessHistoryModel: { collection: mockAccessHistoryCollection },
}));

import { ensureSystemManagementTextIndexes } from "../../../modules/system-management/utils/system-management-indexes.util";

describe("ensureSystemManagementTextIndexes", () => {
    beforeEach(() => {
        jest.clearAllMocks();
        [
            mockUserCollection,
            mockRoleCollection,
            mockPermissionCollection,
            mockAccessHistoryCollection,
        ].forEach((collection) => {
            collection.indexes.mockResolvedValue([]);
            collection.createIndex.mockResolvedValue("created");
        });
    });

    it("creates missing text indexes explicitly", async () => {
        const result = await ensureSystemManagementTextIndexes();

        expect(mockUserCollection.createIndex).toHaveBeenCalledWith(
            {
                username: "text",
                "detail_user.user_code": "text",
                "detail_user.name": "text",
            },
            { name: "user_text_search_idx" }
        );
        expect(mockAccessHistoryCollection.createIndex).toHaveBeenCalledWith(
            {
                username: "text",
                api: "text",
                function_name: "text",
            },
            { name: "access_history_text_search_idx" }
        );
        expect(result).toEqual(
            expect.arrayContaining([
                expect.objectContaining({ name: "user_text_search_idx", created: true }),
                expect.objectContaining({ name: "access_history_text_search_idx", created: true }),
            ])
        );
    });

    it("fails fast when a collection already has a conflicting text index", async () => {
        mockUserCollection.indexes.mockResolvedValueOnce([
            { name: "legacy_text_idx", key: { username: "text" } },
        ]);

        await expect(ensureSystemManagementTextIndexes()).rejects.toThrow(
            "already has a different text index"
        );
    });
});
