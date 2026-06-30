jest.mock(
    "../../../modules/system-management/utils/rbac-invariant-transaction.util",
    () => ({
        // Run the transactional body directly with a no-op session so guard
        // logic is exercised against the mocked repositories.
        runWithGrantAllInvariantLock: (work: any) => work(undefined),
    })
);

import BadRequestError from "../../../errors/bad-request.error";
import ConflictError from "../../../errors/conflict.error";
import NotFoundError from "../../../errors/not-found.error";
import { Permissions } from "../../../enums/permissions.enum";
import { PermissionService } from "../../../modules/system-management/services/permission.service";

const asyncRows = async function* <T>(rows: T[]) {
    for (const row of rows) {
        yield row;
    }
};

describe("PermissionService", () => {
    const superAdminActor = {
        userId: "admin-id",
        grantAll: true,
        permissions: new Set<string>(),
    };

    const createServiceWithMocks = () => {
        const service = new PermissionService();
        const permissionRepository = {
            findPermissionByName: jest.fn(),
            create: jest.fn(),
            updateById: jest.fn(),
            count: jest.fn(),
            countActiveByNames: jest.fn(),
            findAll: jest.fn(),
            findById: jest.fn(),
            exportCursor: jest.fn(),
        };
        const roleRepository = {
            countActiveGrantAllExcept: jest.fn(),
        };
        const userRepository = {
            countActiveUsersWithActiveGrantAllRole: jest.fn(),
        };

        (service as any).permissionRepository = permissionRepository;
        (service as any).roleRepository = roleRepository;
        (service as any).userRepository = userRepository;

        return { service, permissionRepository, roleRepository, userRepository };
    };

    beforeEach(() => {
        jest.clearAllMocks();
    });

    it("rejects duplicate permission names and names outside the enum", async () => {
        const { service, permissionRepository } = createServiceWithMocks();

        permissionRepository.findPermissionByName.mockResolvedValueOnce({
            _id: "existing-permission",
        });

        await expect(
            service.createPermission("admin-id", {
                name: Permissions.LIST_ALL_TEST_REQUESTS,
                description: "List requests",
            } as any)
        ).rejects.toBeInstanceOf(ConflictError);

        await expect(
            service.createPermission("admin-id", {
                name: "custom.permission",
                description: "Custom permission",
            } as any)
        ).rejects.toBeInstanceOf(BadRequestError);
    });

    it("reports missing permissions during get and status changes", async () => {
        const { service, permissionRepository, roleRepository, userRepository } =
            createServiceWithMocks();

        permissionRepository.findById.mockResolvedValueOnce(null);

        await expect(service.getPermissionById("missing-id")).rejects.toBeInstanceOf(
            NotFoundError
        );

        permissionRepository.findById.mockResolvedValueOnce({
            _id: "permission-id",
            name: Permissions.ADD_ROLE,
        });
        roleRepository.countActiveGrantAllExcept.mockResolvedValueOnce(1);
        userRepository.countActiveUsersWithActiveGrantAllRole.mockResolvedValueOnce(1);
        permissionRepository.updateById.mockResolvedValueOnce(null);

        await expect(
            service.changePermissionStatus("admin-id", "missing-id", false)
        ).rejects.toBeInstanceOf(NotFoundError);
    });

    it("does not deactivate the final admin permission when no grant_all role exists", async () => {
        const { service, permissionRepository, roleRepository, userRepository } =
            createServiceWithMocks();

        permissionRepository.findById.mockResolvedValueOnce({
            _id: "permission-id",
            name: Permissions.ADD_ROLE,
        });
        roleRepository.countActiveGrantAllExcept.mockResolvedValueOnce(0);
        userRepository.countActiveUsersWithActiveGrantAllRole.mockResolvedValueOnce(0);
        permissionRepository.countActiveByNames.mockResolvedValueOnce(0);
        // The write happens first inside the transaction; the re-assert then
        // aborts it, so updateById must resolve to a document.
        permissionRepository.updateById.mockResolvedValueOnce({
            _id: "permission-id",
        });

        await expect(
            service.changePermissionStatus("admin-id", "permission-id", false)
        ).rejects.toBeInstanceOf(BadRequestError);
    });

    it("lists permissions using search, sort, and pagination", async () => {
        const { service, permissionRepository } = createServiceWithMocks();
        permissionRepository.count.mockResolvedValueOnce(1);
        permissionRepository.findAll.mockResolvedValueOnce([
            { name: Permissions.LIST_ALL_TEST_REQUESTS },
        ]);

        const result = await service.listAllPermissions({
            search: "LIST",
            sort: ["name"],
            page: 2,
            limit: 10,
        } as any);

        expect(result).toEqual({
            total: 1,
            permissions: [{ name: Permissions.LIST_ALL_TEST_REQUESTS }],
            page: 2,
            limit: 10,
        });
        expect(permissionRepository.count).toHaveBeenCalledWith({
            $text: { $search: "\"LIST\"" },
        });
        expect(permissionRepository.findAll).toHaveBeenCalledWith(
            expect.any(Object),
            { name: 1 },
            2,
            10
        );
    });

    it("exports permission rows through a cursor", async () => {
        const { service, permissionRepository } = createServiceWithMocks();
        permissionRepository.count.mockResolvedValueOnce(1);
        permissionRepository.exportCursor.mockReturnValueOnce(
            asyncRows([
                {
                    _id: "permission-id",
                    name: Permissions.EDIT_TEST_REQUEST,
                    description: "Edit requests",
                    status: false,
                    created_by: { username: "creator" },
                    updated_by: { username: "updater" },
                    created_at: new Date("2026-01-01T00:00:00.000Z"),
                    updated_at: new Date("2026-01-02T00:00:00.000Z"),
                },
            ])
        );

        const csv = await service.exportPermissions();

        expect(csv).toContain(Permissions.EDIT_TEST_REQUEST);
        expect(csv).toContain("Không hoạt động");
    });

    it("imports permissions with create, update, and failure rows", async () => {
        const { service, permissionRepository } = createServiceWithMocks();

        permissionRepository.findPermissionByName
            .mockResolvedValueOnce(null)
            .mockResolvedValueOnce({
                _id: { toString: () => "existing-permission-id" },
                name: Permissions.EDIT_TEST_REQUEST,
            });
        permissionRepository.create.mockResolvedValue({});
        permissionRepository.updateById.mockResolvedValue({});

        const csv = [
            "Tên quyền,Mô tả,Trạng thái",
            `${Permissions.GET_PATIENT},New description,Hoạt động`,
            `${Permissions.EDIT_TEST_REQUEST},Updated description,Không hoạt động`,
            "custom.permission,Custom description,Hoạt động",
        ].join("\n");

        const result = await service.importPermissions(superAdminActor, csv);

        expect(result).toEqual({
            totalRecords: 3,
            successCount: 2,
            failedCount: 1,
            errors: [
                {
                    row: 3,
                    error: "Ten quyen phai nam trong Permissions enum",
                },
            ],
        });
        expect(permissionRepository.create).toHaveBeenCalledWith(
            expect.objectContaining({
                name: Permissions.GET_PATIENT,
                description: "New description",
                status: true,
            })
        );
        expect(permissionRepository.updateById).toHaveBeenCalledWith(
            "existing-permission-id",
            expect.objectContaining({
                description: "Updated description",
                status: false,
            })
        );
    });
});
