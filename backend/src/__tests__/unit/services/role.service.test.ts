jest.mock(
    "../../../modules/system-management/utils/rbac-invariant-transaction.util",
    () => ({
        // Run the transactional body directly with a no-op session so guard
        // logic is exercised against the mocked repositories.
        runWithGrantAllInvariantLock: (work: any) => work(undefined),
    })
);

import { Types } from "mongoose";

import BadRequestError from "../../../errors/bad-request.error";
import ConflictError from "../../../errors/conflict.error";
import ForbiddenError from "../../../errors/forbidden.error";
import NotFoundError from "../../../errors/not-found.error";
import { Permissions } from "../../../enums/permissions.enum";
import { RoleService } from "../../../modules/system-management/services/role.service";

const asyncRows = async function* <T>(rows: T[]) {
    for (const row of rows) {
        yield row;
    }
};

describe("RoleService", () => {
    const superAdminActor = {
        userId: "admin-id",
        grantAll: true,
        permissions: new Set<string>(),
    };

    const createServiceWithMocks = () => {
        const service = new RoleService();
        const roleRepository = {
            findRoleByName: jest.fn(),
            findById: jest.fn(),
            create: jest.fn(),
            count: jest.fn(),
            countActiveGrantAllExcept: jest.fn(),
            findAll: jest.fn(),
            updateById: jest.fn(),
            findAllWithPermissions: jest.fn(),
            exportCursorWithPermissions: jest.fn(),
        };
        const permissionRepository = {
            findByIds: jest.fn(),
            findPermissionByName: jest.fn(),
        };
        const userRepository = {
            countActiveUsersWithActiveGrantAllRole: jest.fn(),
        };

        (service as any).roleRepository = roleRepository;
        (service as any).permissionRepository = permissionRepository;
        (service as any).userRepository = userRepository;

        return { service, roleRepository, permissionRepository, userRepository };
    };

    beforeEach(() => {
        jest.clearAllMocks();
    });

    it("rejects duplicate role names and missing permission references", async () => {
        const { service, roleRepository, permissionRepository } =
            createServiceWithMocks();

        roleRepository.findRoleByName.mockResolvedValueOnce({ _id: "role-id" });

        await expect(
            service.createRole("admin-id", {
                name: "Operator",
                grant_all: false,
            } as any)
        ).rejects.toBeInstanceOf(ConflictError);

        roleRepository.findById.mockResolvedValueOnce({
            _id: "role-id",
            grant_all: false,
            status: true,
        });
        permissionRepository.findByIds.mockResolvedValueOnce([{ _id: "p1" }]);

        await expect(
            service.updateRole("admin-id", "role-id", {
                permissions: ["p1", "missing-p2"],
            } as any)
        ).rejects.toBeInstanceOf(BadRequestError);
    });

    it("reports missing roles during update and status changes", async () => {
        const { service, roleRepository, userRepository } = createServiceWithMocks();

        roleRepository.findById.mockResolvedValueOnce(null);

        await expect(
            service.updateRole("admin-id", "missing-role", {
                permissions: ["p1"],
            } as any)
        ).rejects.toBeInstanceOf(NotFoundError);

        roleRepository.findById.mockResolvedValueOnce(null);

        await expect(
            service.changeRoleStatus("admin-id", "missing-role", false)
        ).rejects.toBeInstanceOf(NotFoundError);
    });

    it("requires grant_all actor before changing grant_all and protects the last active grant_all role", async () => {
        const { service, roleRepository, userRepository } = createServiceWithMocks();

        roleRepository.findRoleByName.mockResolvedValueOnce(null);
        await expect(
            service.createRole("admin-id", {
                name: "Super",
                grant_all: true,
            } as any)
        ).rejects.toBeInstanceOf(ForbiddenError);

        roleRepository.findById.mockResolvedValueOnce({
            _id: "role-id",
            grant_all: true,
            status: true,
        });

        await expect(
            service.changeRoleStatus("admin-id", "role-id", false)
        ).rejects.toBeInstanceOf(ForbiddenError);

        roleRepository.findById.mockResolvedValueOnce({
            _id: "role-id",
            grant_all: true,
            status: true,
        });
        userRepository.countActiveUsersWithActiveGrantAllRole.mockResolvedValueOnce(0);
        // The write happens first inside the transaction; the re-assert then
        // aborts it, so updateById must resolve to a document.
        roleRepository.updateById.mockResolvedValueOnce({ _id: "role-id" });

        await expect(
            service.changeRoleStatus("admin-id", "role-id", false, true)
        ).rejects.toBeInstanceOf(BadRequestError);
    });

    it("exports role rows through a cursor", async () => {
        const { service, roleRepository } = createServiceWithMocks();
        roleRepository.count.mockResolvedValueOnce(1);
        roleRepository.exportCursorWithPermissions.mockReturnValueOnce(
            asyncRows([
                {
                    _id: "role-id",
                    name: "Operator",
                    description: "Can operate analyzers",
                    grant_all: false,
                    status: true,
                    permissions: [{ name: Permissions.LIST_ALL_TEST_REQUESTS }],
                    created_by: { username: "creator" },
                    updated_by: { username: "updater" },
                    created_at: new Date("2026-01-01T00:00:00.000Z"),
                    updated_at: new Date("2026-01-02T00:00:00.000Z"),
                },
            ])
        );

        const csv = await service.exportRoles();

        expect(csv).toContain("Operator");
        expect(csv).toContain(Permissions.LIST_ALL_TEST_REQUESTS);
        expect(csv).toContain("Hoạt động");
    });

    it("imports roles with create, update, permission mapping, and failure rows", async () => {
        const { service, roleRepository, permissionRepository } =
            createServiceWithMocks();
        const existingRoleId = new Types.ObjectId();
        const permissionId = new Types.ObjectId();

        permissionRepository.findPermissionByName.mockResolvedValue({
            _id: permissionId,
        });
        roleRepository.findRoleByName
            .mockResolvedValueOnce(null)
            .mockResolvedValueOnce({
                _id: existingRoleId,
                permissions: [],
                grant_all: false,
                status: true,
            });
        roleRepository.create.mockResolvedValue({});
        roleRepository.updateById.mockResolvedValue({});

        const csv = [
            "Tên vai trò,Mô tả,Cấp tất cả quyền,Trạng thái,Các quyền",
            `New Role,New description,Không,Hoạt động,${Permissions.LIST_ALL_TEST_REQUESTS}`,
            `Existing Role,Existing description,Có,Không hoạt động,${Permissions.LIST_ALL_TEST_REQUESTS}`,
            ",Missing name,Không,Hoạt động,test_request.list_all",
        ].join("\n");

        const result = await service.importRoles("admin-id", csv, true);

        expect(result).toEqual({
            totalRecords: 3,
            successCount: 2,
            failedCount: 1,
            errors: [{ row: 3, error: "Ten vai tro la bat buoc" }],
        });
        expect(roleRepository.create).toHaveBeenCalledWith(
            expect.objectContaining({
                name: "New Role",
                permissions: [permissionId],
                status: true,
            })
        );
        expect(roleRepository.updateById).toHaveBeenCalledWith(
            existingRoleId.toString(),
            expect.objectContaining({
                grant_all: true,
                status: false,
                permissions: [permissionId],
            })
        );
    });

    it("fails imported role rows that reference unknown permissions", async () => {
        const { service, roleRepository, permissionRepository } =
            createServiceWithMocks();

        permissionRepository.findPermissionByName.mockResolvedValue(null);
        roleRepository.findRoleByName.mockResolvedValue(null);

        const csv = [
            "Tên vai trò,Mô tả,Cấp tất cả quyền,Trạng thái,Các quyền",
            "Role With Missing Permission,Description,Không,Hoạt động,unknown.permission",
        ].join("\n");

        const result = await service.importRoles("admin-id", csv, superAdminActor);

        expect(result).toEqual({
            totalRecords: 1,
            successCount: 0,
            failedCount: 1,
            errors: [{ row: 1, error: "Mot so quyen khong ton tai" }],
        });
        expect(roleRepository.create).not.toHaveBeenCalled();
        expect(roleRepository.updateById).not.toHaveBeenCalled();
    });

    it("clears permissions when an existing imported role has an explicit blank permissions column", async () => {
        const { service, roleRepository } = createServiceWithMocks();
        const existingRoleId = new Types.ObjectId();

        roleRepository.findRoleByName.mockResolvedValueOnce({
            _id: existingRoleId,
            permissions: [{ _id: new Types.ObjectId() }],
            grant_all: false,
            status: true,
        });
        roleRepository.updateById.mockResolvedValue({});

        const csv = [
            "Ten vai tro,Mo ta,Cap tat ca quyen,Trang thai,Cac quyen",
            "Existing Role,Existing description,Khong,Hoat dong,",
        ].join("\n");

        const result = await service.importRoles("admin-id", csv, superAdminActor);

        expect(result.successCount).toBe(1);
        expect(roleRepository.updateById).toHaveBeenCalledWith(
            existingRoleId.toString(),
            expect.objectContaining({
                permissions: [],
            })
        );
    });
});
