import { Types } from "mongoose";

import ConflictError from "../../../errors/conflict.error";
import ForbiddenError from "../../../errors/forbidden.error";
import NotFoundError from "../../../errors/not-found.error";
import { Gender } from "../../../enums/gender.enum";
import { UserService } from "../../../modules/system-management/services/user.service";

const asyncRows = async function* <T>(rows: T[]) {
    for (const row of rows) {
        yield row;
    }
};

describe("UserService", () => {
    const superAdminActor = {
        userId: "admin-id",
        grantAll: true,
        permissions: new Set<string>(),
    };

    const createServiceWithMocks = () => {
        const service = new UserService();
        const userRepository = {
            findUserByUsername: jest.fn(),
            findUserByUserCode: jest.fn().mockResolvedValue(null),
            create: jest.fn(),
            findExtendedUserById: jest.fn(),
            count: jest.fn(),
            findAll: jest.fn(),
            updateById: jest.fn(),
            updateByIds: jest.fn(),
            exportCursor: jest.fn(),
            revokeUserSessions: jest.fn(),
        };
        const roleRepository = {
            findByIds: jest.fn(),
            findRoleByName: jest.fn(),
        };

        (service as any).userRepository = userRepository;
        (service as any).roleRepository = roleRepository;

        return { service, userRepository, roleRepository };
    };

    beforeEach(() => {
        jest.clearAllMocks();
    });

    it("rejects duplicate usernames and missing role references during create/update", async () => {
        const { service, userRepository, roleRepository } =
            createServiceWithMocks();

        userRepository.findUserByUsername.mockResolvedValueOnce({
            _id: "existing-user-id",
        });

        await expect(
            service.createUser(superAdminActor, {
                username: "duplicate",
                password: "Password123!",
                roles: ["507f1f77bcf86cd799439011"],
                detail_user: {
                    user_code: "U001",
                    name: "Duplicate User",
                    gender: Gender.OTHER,
                },
            } as any)
        ).rejects.toBeInstanceOf(ConflictError);

        userRepository.findUserByUsername.mockResolvedValueOnce(null);
        roleRepository.findByIds.mockResolvedValueOnce([]);

        await expect(
            service.createUser(superAdminActor, {
                username: "missing-role",
                password: "Password123!",
                roles: ["507f1f77bcf86cd799439011"],
                detail_user: {
                    user_code: "U002",
                    name: "Missing Role",
                    gender: Gender.OTHER,
                },
            } as any)
        ).rejects.toBeInstanceOf(NotFoundError);

        roleRepository.findByIds.mockResolvedValueOnce([{ _id: "role-1" }]);
        userRepository.updateById.mockResolvedValueOnce(null);

        await expect(
            service.updateUser(superAdminActor, "missing-user-id", {
                roles: ["507f1f77bcf86cd799439011"],
            } as any)
        ).rejects.toBeInstanceOf(NotFoundError);
    });

    it("revokes sessions when admin updates a user password", async () => {
        const { service, userRepository } = createServiceWithMocks();
        userRepository.updateById.mockResolvedValueOnce({
            _id: "target-user-id",
        });
        userRepository.revokeUserSessions.mockResolvedValueOnce({});

        await service.updateUser(superAdminActor, "target-user-id", {
            password: "NewPassword123!",
        } as any);

        expect(userRepository.updateById).toHaveBeenCalledWith(
            "target-user-id",
            {
                $set: expect.objectContaining({
                    password: expect.stringMatching(/^\$2[aby]\$/),
                    password_reset_required: true,
                    updated_by: "admin-id",
                }),
            }
        );
        expect(userRepository.revokeUserSessions).toHaveBeenCalledWith("target-user-id");
    });

    it("updates roles through $set without dotted array keys", async () => {
        const { service, userRepository, roleRepository } = createServiceWithMocks();
        const roleIds = [
            "507f1f77bcf86cd799439011",
            "507f1f77bcf86cd799439012",
        ];

        roleRepository.findByIds.mockResolvedValueOnce([
            { _id: roleIds[0] },
            { _id: roleIds[1] },
        ]);
        userRepository.findExtendedUserById.mockResolvedValueOnce({
            _id: "target-user-id",
            status: true,
            roles: [],
        });
        userRepository.updateById.mockResolvedValueOnce({
            _id: "target-user-id",
        });

        await service.updateUser(superAdminActor, "target-user-id", {
            roles: roleIds,
            detail_user: {
                name: "Updated User",
            },
        } as any);

        const update = userRepository.updateById.mock.calls[0][1];
        expect(update).toEqual({
            $set: expect.objectContaining({
                roles: roleIds,
                "detail_user.name": "Updated User",
                updated_by: "admin-id",
            }),
        });
        expect(Object.prototype.hasOwnProperty.call(update, "roles[0]")).toBe(false);
        expect(Object.prototype.hasOwnProperty.call(update.$set, "roles[0]")).toBe(false);
    });

    it("blocks self status changes and reports missing users", async () => {
        const { service, userRepository } = createServiceWithMocks();

        await expect(
            service.changeUserStatus("same-user-id", "same-user-id", false)
        ).rejects.toBeInstanceOf(ForbiddenError);

        userRepository.findExtendedUserById.mockResolvedValueOnce(null);

        await expect(
            service.changeUserStatus("admin-id", "missing-user-id", false)
        ).rejects.toBeInstanceOf(NotFoundError);
    });

    it("blocks self status changes in bulk and detects missing users", async () => {
        const { service, userRepository } = createServiceWithMocks();

        await expect(
            service.changeManyUserStatus("same-user-id", ["same-user-id"], false)
        ).rejects.toBeInstanceOf(ForbiddenError);

        userRepository.updateByIds.mockResolvedValueOnce({ matchedCount: 1 });

        await expect(
            service.changeManyUserStatus("admin-id", ["user-1", "missing-user"], false)
        ).rejects.toBeInstanceOf(NotFoundError);
    });

    it("exports lean user rows without password fields through a cursor", async () => {
        const { service, userRepository } = createServiceWithMocks();
        userRepository.count.mockResolvedValueOnce(1);
        userRepository.exportCursor.mockReturnValueOnce(
            asyncRows([
                {
                    _id: "user-id",
                    username: "=cmd|' /C calc'!A0",
                    password: "hashed-secret",
                    status: true,
                    detail_user: {
                        user_code: "U003",
                        name: "Exported User",
                        dob: new Date("1990-01-02T00:00:00.000Z"),
                        address: "Hanoi",
                        gender: Gender.FEMALE,
                    },
                    roles: [{ name: "Operator" }],
                    created_by: { username: "creator" },
                    updated_by: { username: "updater" },
                    created_at: new Date("2026-01-01T00:00:00.000Z"),
                    updated_at: new Date("2026-01-02T00:00:00.000Z"),
                },
            ])
        );

        const csv = await service.exportUsers();

        expect(csv).toContain("'=cmd|' /C calc'!A0");
        expect(csv).toContain("Operator");
        expect(csv).not.toContain("hashed-secret");
    });

    it("imports CSV rows without accepting password values", async () => {
        const { service, userRepository, roleRepository } =
            createServiceWithMocks();
        const roleId = new Types.ObjectId();

        roleRepository.findRoleByName.mockResolvedValue({ _id: roleId });
        userRepository.findUserByUsername
            .mockResolvedValueOnce(null)
            .mockResolvedValueOnce({
                _id: { toString: () => "existing-id" },
            });
        userRepository.create.mockResolvedValue({});
        userRepository.updateById.mockResolvedValue({});

        const csv = [
            "Tên tài khoản,Mã nhân sự,Tên,Giới tính,Vai trò,Trạng thái",
            "new-user,U004,New User,Nữ,Operator,Hoạt động",
            "existing-user,U005,Existing User,other,Operator,Không hoạt động",
            ",U006,Missing Username,Nam,Operator,Hoạt động",
        ].join("\n");

        const result = await service.importUsers(superAdminActor, csv);

        expect(result).toEqual({
            totalRecords: 3,
            successCount: 2,
            failedCount: 1,
            errors: [{ row: 3, error: "Ten tai khoan la bat buoc" }],
        });
        expect(userRepository.create).toHaveBeenCalledWith(
            expect.objectContaining({
                username: "new-user",
                status: true,
                roles: [roleId],
                password_reset_required: true,
                password: expect.stringMatching(/^\$2[aby]\$/),
                detail_user: expect.objectContaining({
                    user_code: "U004",
                    gender: Gender.FEMALE,
                }),
            })
        );
        expect(userRepository.updateById).toHaveBeenCalledWith(
            "existing-id",
            expect.objectContaining({
                status: false,
                roles: [roleId],
                detail_user: expect.objectContaining({
                    gender: Gender.OTHER,
                }),
            })
        );
        expect(userRepository.updateById.mock.calls[0][1]).not.toHaveProperty("password");
    });

    it("rejects password values and unknown roles in user CSV import", async () => {
        const { service, userRepository, roleRepository } =
            createServiceWithMocks();

        userRepository.findUserByUsername.mockResolvedValue(null);
        roleRepository.findRoleByName.mockResolvedValue(null);

        const csv = [
            "Tên tài khoản,Mã nhân sự,Tên,Giới tính,Vai trò,Mật khẩu,Trạng thái",
            "with-password,U007,With Password,other,Operator,Password123!,Hoạt động",
            "missing-role,U008,Missing Role,other,UnknownRole,,Hoạt động",
        ].join("\n");

        const result = await service.importUsers(superAdminActor, csv);

        expect(result.successCount).toBe(0);
        expect(result.failedCount).toBe(2);
        expect(result.errors[0].error).toContain("CSV khong duoc chua mat khau");
        expect(result.errors[1].error).toBe("Mot so vai tro khong ton tai");
        expect(userRepository.create).not.toHaveBeenCalled();
    });

    it("keeps existing roles when role column is absent and fails explicit blank role column", async () => {
        const { service, userRepository } = createServiceWithMocks();
        userRepository.findUserByUsername
            .mockResolvedValueOnce({
                _id: { toString: () => "existing-keep-id" },
            })
            .mockResolvedValueOnce({
                _id: { toString: () => "existing-blank-id" },
            });
        userRepository.updateById.mockResolvedValue({});

        const csvWithoutRoleColumn = [
            "Ten tai khoan,Ma nhan su,Ten,Gioi tinh,Trang thai",
            "existing-keep,U012,Existing Keep,other,Hoat dong",
        ].join("\n");
        const keepResult = await service.importUsers(superAdminActor, csvWithoutRoleColumn);

        expect(keepResult.successCount).toBe(1);
        expect(userRepository.updateById).toHaveBeenCalledWith(
            "existing-keep-id",
            expect.not.objectContaining({
                roles: expect.anything(),
            })
        );

        const csvWithBlankRoleColumn = [
            "Ten tai khoan,Ma nhan su,Ten,Gioi tinh,Vai tro,Trang thai",
            "existing-blank,U013,Existing Blank,other,,Hoat dong",
        ].join("\n");
        const blankResult = await service.importUsers(superAdminActor, csvWithBlankRoleColumn);

        expect(blankResult.successCount).toBe(0);
        expect(blankResult.errors[0].error).toBe("Vai tro khong duoc de trong");
    });

    it("fails rows with invalid user import status, gender, or date", async () => {
        const { service, userRepository } = createServiceWithMocks();
        userRepository.findUserByUsername.mockResolvedValue(null);

        const csv = [
            "Tên tài khoản,Mã nhân sự,Tên,Giới tính,Vai trò,Ngày sinh,Trạng thái",
            "bad-status,U009,Bad Status,other,Operator,2020-01-01,Unknown",
            "bad-gender,U010,Bad Gender,Alien,Operator,2020-01-01,Hoạt động",
            "bad-date,U011,Bad Date,other,Operator,not-a-date,Hoạt động",
        ].join("\n");

        const result = await service.importUsers(superAdminActor, csv);

        expect(result.successCount).toBe(0);
        expect(result.failedCount).toBe(3);
        expect(result.errors.map((error) => error.error)).toEqual([
            "Trang thai khong hop le",
            "Gioi tinh khong hop le",
            "Ngay sinh khong hop le",
        ]);
    });
});
