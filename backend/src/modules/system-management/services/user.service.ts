import bcrypt from "bcryptjs";
import { randomBytes } from "crypto";
import { parse } from "csv-parse/sync";
import { dot } from "dot-object";
import { ClientSession, Types } from "mongoose";
import { z } from "zod";

import BadRequestError from "../../../errors/bad-request.error";
import ConflictError from "../../../errors/conflict.error";
import ForbiddenError from "../../../errors/forbidden.error";
import NotFoundError from "../../../errors/not-found.error";
import { Gender } from "../../../enums/gender.enum";
import { Permissions } from "../../../enums/permissions.enum";
import { formatDate, formatGender } from "../../../utils/util";
import { ADMIN_CRITICAL_PERMISSION_SET } from "../constants/admin-permissions.constant";
import { IDetailUser } from "../interfaces/user.interface";
import { RoleRepository } from "../repositories/role.repository";
import { UserRepository } from "../repositories/user.repository";
import {
    CreateUserSchema,
    FindUserQuerySchema,
    UpdateUserSchema,
} from "../validations/user.validation";
import {
    CsvChunkWriter,
    MAX_CSV_EXPORT_ROWS,
    writeCsvRows,
} from "../utils/csv-export.util";
import { parseStrictDate } from "../utils/date-parse.util";
import {
    buildSystemManagementTextSearchFilter,
    buildSystemManagementTextSearchSort,
} from "../utils/text-search.util";
import {
    ActorContext,
    actorHasPermission,
    normalizeActorContext,
} from "../utils/actor-context.util";
import {
    buildAllowedSortQuery,
    withSystemManagementPagination,
} from "../utils/query-options.util";
import { runWithGrantAllInvariantLock } from "../utils/rbac-invariant-transaction.util";

const PASSWORD_CSV_HEADERS = ["Mat khau", "Mật khẩu", "Password", "password"];
const ACTIVE_STATUS_VALUES = new Set(["hoat dong", "active", "true", "1"]);
const INACTIVE_STATUS_VALUES = new Set(["khong hoat dong", "inactive", "false", "0"]);
const MAX_CSV_IMPORT_ROWS = 1000;
const MAX_CSV_IMPORT_ERRORS = 100;

const normalizeCsvValue = (value: unknown) =>
    String(value ?? "")
        .trim()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/\u0111/g, "d")
        .replace(/đ/g, "d")
        .replace(/Ä‘/g, "d");

const findCsvKey = (record: Record<string, unknown>, names: string[]) => {
    for (const name of names) {
        if (record[name] !== undefined) {
            return name;
        }
    }

    const normalizedNames = new Set(names.map((name) => normalizeCsvValue(name)));
    return Object.keys(record).find((key) =>
        normalizedNames.has(normalizeCsvValue(key))
    );
};

const readCell = (record: Record<string, unknown>, names: string[]) => {
    const key = findCsvKey(record, names);
    if (key !== undefined) {
        return String(record[key] ?? "").trim();
    }
    return "";
};

const hasCell = (record: Record<string, unknown>, names: string[]) => {
    return findCsvKey(record, names) !== undefined;
};

const requireCell = (record: Record<string, unknown>, names: string[], label: string) => {
    const value = readCell(record, names);
    if (!value) {
        throw new Error(`${label} la bat buoc`);
    }
    return value;
};

const parseStatusCell = (value: string, label: string, defaultValue = true) => {
    if (!value) {
        return defaultValue;
    }

    const normalized = normalizeCsvValue(value);
    if (ACTIVE_STATUS_VALUES.has(normalized)) return true;
    if (INACTIVE_STATUS_VALUES.has(normalized)) return false;

    throw new Error(`${label} khong hop le`);
};

const parseGenderCell = (value: string) => {
    const normalized = normalizeCsvValue(value);
    if (normalized === "nam" || normalized === "male") return Gender.MALE;
    if (normalized === "nu" || normalized === "female") return Gender.FEMALE;
    if (normalized === "khac" || normalized === "other") return Gender.OTHER;

    throw new Error("Gioi tinh khong hop le");
};

const parseDateCell = (value: string) => parseStrictDate(value);

const getImportErrorMessage = (error: unknown) => {
    if (error instanceof z.ZodError) {
        return error.errors[0]?.message ?? "Dong CSV khong hop le";
    }

    const duplicateMessage = getDuplicateKeyMessage(error);
    if (duplicateMessage) {
        return duplicateMessage;
    }

    return error instanceof Error ? error.message : "Loi khong xac dinh";
};

const getDuplicateKeyMessage = (error: unknown) => {
    if (!error || typeof error !== "object" || (error as any).code !== 11000) {
        return undefined;
    }

    const keyPattern = (error as any).keyPattern ?? {};
    if (keyPattern.username) {
        return "Tên tài khoản đã tồn tại";
    }
    if (keyPattern["detail_user.user_code"]) {
        return "Mã nhân sự đã tồn tại";
    }

    return "Dữ liệu đã tồn tại";
};

const roleIdOf = (role: any) =>
    role?._id?.toString?.() ?? role?.id?.toString?.() ?? role?.toString?.();

const userIdOf = (user: any) =>
    user?._id?.toString?.() ?? user?.id?.toString?.() ?? user?.toString?.();

const roleHasCriticalPermission = (role: any) => {
    const permissions = role?.permissions;
    if (!Array.isArray(permissions)) {
        return false;
    }

    return permissions.some((permission: any) => {
        const name = typeof permission === "string" ? permission : permission?.name;
        return typeof name === "string" && ADMIN_CRITICAL_PERMISSION_SET.has(name);
    });
};

const isSensitiveRole = (role: any) =>
    role?.grant_all === true || roleHasCriticalPermission(role);

const isActiveGrantAllUser = (user: any) =>
    user?.status !== false &&
    Array.isArray(user?.roles) &&
    user.roles.some((role: any) => role?.status !== false && role?.grant_all === true);

type UserExportRow = {
    id: string;
    username: string;
    status: string;
    user_code: string;
    name: string;
    avatar: string;
    dob: string;
    address: string;
    gender: string;
    roles: string;
    created_by: string;
    updated_by: string;
    created_at: string;
    updated_at: string;
};

export class UserService {
    private readonly userRepository: UserRepository;
    private readonly roleRepository: RoleRepository;

    constructor() {
        this.userRepository = new UserRepository();
        this.roleRepository = new RoleRepository();
    }

    private assertNoDuplicateIds(ids: string[], label: string) {
        if (new Set(ids).size !== ids.length) {
            throw new BadRequestError(`${label} bi trung lap`);
        }
    }

    private async loadAssignableRoles(roleIds: string[]): Promise<any[]> {
        this.assertNoDuplicateIds(roleIds, "Vai tro");

        const repository = this.roleRepository as any;
        const roles: any[] = (
            typeof repository.findActiveRolesByIdsWithPermissions === "function"
                ? await repository.findActiveRolesByIdsWithPermissions(roleIds)
                : await this.roleRepository.findByIds(roleIds)
        ) ?? [];

        if (roles.length !== roleIds.length) {
            throw new NotFoundError(
                roleIds.length === 1
                    ? "Vai tro khong ton tai hoac khong hoat dong"
                    : "Mot so vai tro khong ton tai hoac khong hoat dong"
            );
        }

        return roles;
    }

    private assertActorCanAssignRoles(actor: ActorContext, roles: any[]) {
        if (actor.grantAll) {
            return;
        }

        if (roles.some(isSensitiveRole)) {
            throw new ForbiddenError("Chi super-admin moi duoc gan vai tro quan tri nhay cam");
        }
    }

    private async assertKeepsActiveGrantAllUser(
        existingUser: any,
        nextRoles: any[] | undefined,
        nextStatus?: boolean,
        session?: ClientSession
    ) {
        const currentIsActiveGrantAll = isActiveGrantAllUser(existingUser);
        const nextIsActive = nextStatus ?? (existingUser?.status !== false);
        const nextHasGrantAllRole = nextRoles
            ? nextRoles.some((role) => role?.status !== false && role?.grant_all === true)
            : currentIsActiveGrantAll;

        if (!currentIsActiveGrantAll || (nextIsActive && nextHasGrantAllRole)) {
            return;
        }

        const targetUserId = userIdOf(existingUser);
        const repository = this.userRepository as any;
        if (typeof repository.countActiveUsersWithActiveGrantAllRole !== "function") {
            return;
        }

        const remainingAdminUsers =
            await repository.countActiveUsersWithActiveGrantAllRole({
                excludeUserIds: targetUserId ? [targetUserId] : [],
            }, session);

        if (remainingAdminUsers === 0) {
            throw new BadRequestError("Khong the lam mat super-admin dang hoat dong cuoi cung");
        }
    }

    private assertActorCanRunCsvOperation(
        actor: ActorContext,
        permission: Permissions,
        operationLabel: string
    ) {
        if (!actorHasPermission(actor, permission)) {
            throw new ForbiddenError(`Ban khong co quyen ${operationLabel}`);
        }
    }

    private async assertUniqueUserCode(userCode: string, excludeId?: string) {
        const repository = this.userRepository as any;
        if (typeof repository.findUserByUserCode !== "function") {
            return;
        }

        const existingUserCode = await repository.findUserByUserCode(userCode, excludeId);
        if (existingUserCode) {
            throw new ConflictError("Mã nhân sự đã tồn tại");
        }
    }

    createUser = async (
        actorInput: any,
        data: z.infer<typeof CreateUserSchema>
    ) => {
        const actor = normalizeActorContext(actorInput);
        const userId = actor.userId;
        const existingUser = await this.userRepository.findUserByUsername(
            data.username
        );

        if (existingUser) {
            throw new ConflictError("Tên tài khoản đã tồn tại");
        }
        await this.assertUniqueUserCode(data.detail_user.user_code);
        const roles = await this.loadAssignableRoles(data.roles);
        this.assertActorCanAssignRoles(actor, roles);

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(data.password, salt);

        let user: any;
        try {
            user = await this.userRepository.create({
                username: data.username,
                password: hashedPassword,
                detail_user: data.detail_user,
                roles: roles.map((role: any) => role._id),
                created_by: userId,
            });
        } catch (error) {
            const duplicateMessage = getDuplicateKeyMessage(error);
            if (duplicateMessage) {
                throw new ConflictError(duplicateMessage);
            }
            throw error;
        }

        const sanitizedUser = typeof user.toObject === "function"
            ? user.toObject()
            : { ...user };
        delete sanitizedUser.password;

        return sanitizedUser;
    };

    getUserById = async (id: string) => {
        const user = await this.userRepository.findExtendedUserById(id);
        if (!user) {
            throw new NotFoundError("Nguoi dung khong ton tai");
        }
        return user;
    };

    listAllUsers = async (query: z.infer<typeof FindUserQuerySchema>) => {
        const { search, sort, page, limit, roles, status } =
            withSystemManagementPagination(query);

        const filter = buildSystemManagementTextSearchFilter(
            search,
            { roles, status }
        );

        const sortOptions = buildSystemManagementTextSearchSort(
            search,
            buildAllowedSortQuery(sort, [
                "username",
                "status",
                "roles",
                "detail_user.user_code",
                "detail_user.name",
                "created_at",
                "updated_at",
            ])
        );
        const total = await this.userRepository.count(filter);
        const users = await this.userRepository.findAll(filter, sortOptions, page, limit);

        return { total, users, page, limit };
    };

    updateUser = async (
        actorInput: any,
        id: string,
        data: z.infer<typeof UpdateUserSchema>
    ) => {
        const actor = normalizeActorContext(actorInput);
        const userId = actor.userId;
        const passwordChanged = Boolean(data.password);
        if (data.password) {
            const salt = await bcrypt.genSalt(10);
            data.password = await bcrypt.hash(data.password, salt);
        }

        const { roles: requestedRoles, ...profileData } = data;
        let roles: any[] | undefined;
        let existingUser: any;
        if (requestedRoles) {
            if (actor.userId && actor.userId.toString() === id) {
                throw new ForbiddenError("Ban khong the tu thay doi vai tro cua chinh minh");
            }
            roles = await this.loadAssignableRoles(requestedRoles);
            this.assertActorCanAssignRoles(actor, roles);

            existingUser = await this.userRepository.findExtendedUserById(id);
            if (!existingUser) {
                throw new NotFoundError("Nguoi dung khong ton tai");
            }
            await this.assertKeepsActiveGrantAllUser(existingUser, roles);
        }

        if (data.detail_user?.user_code) {
            await this.assertUniqueUserCode(data.detail_user.user_code, id);
        }

        const setPayload: Record<string, unknown> = {
            ...dot(profileData),
            ...(roles ? { roles: roles.map((role) => role._id ?? roleIdOf(role)) } : {}),
            ...(passwordChanged ? { password_reset_required: actor.userId?.toString?.() !== id } : {}),
            updated_by: userId,
        };

        const writeUser = async (session?: ClientSession) => {
            let updated: any;
            try {
                updated = session
                    ? await this.userRepository.updateById(
                          id,
                          { $set: setPayload },
                          session
                      )
                    : await this.userRepository.updateById(id, {
                          $set: setPayload,
                      });
            } catch (error) {
                const duplicateMessage = getDuplicateKeyMessage(error);
                if (duplicateMessage) {
                    throw new ConflictError(duplicateMessage);
                }
                throw error;
            }
            if (!updated) {
                throw new NotFoundError("Nguoi dung khong ton tai");
            }
            return updated;
        };

        // A role change that could strip grant-all from a currently-active
        // super-admin must serialize against concurrent invariant mutations and
        // re-assert inside the transaction so the last admin cannot be removed.
        const isRiskyRoleChange =
            Boolean(requestedRoles) &&
            existingUser &&
            isActiveGrantAllUser(existingUser);

        const updatedUser = isRiskyRoleChange
            ? await runWithGrantAllInvariantLock(async (session) => {
                  const updated = await writeUser(session);
                  await this.assertKeepsActiveGrantAllUser(
                      existingUser,
                      roles,
                      undefined,
                      session
                  );
                  return updated;
              })
            : await writeUser();

        if (passwordChanged || requestedRoles) {
            await this.userRepository.revokeUserSessions(id);
        }

        return updatedUser;
    };

    changeUserStatus = async (actorInput: any, id: string, status: boolean) => {
        const actor = normalizeActorContext(actorInput);
        const userId = actor.userId;
        if (userId && userId.toString() === id) {
            throw new ForbiddenError("Bạn không thể tự khóa trạng thái của chính mình!");
        }

        const existingUser = await this.userRepository.findExtendedUserById(id);
        if (!existingUser) {
            throw new NotFoundError("Nguoi dung khong ton tai");
        }

        const isRiskyDeactivation =
            status === false && isActiveGrantAllUser(existingUser);

        let updatedUser: any;
        if (!isRiskyDeactivation) {
            await this.assertKeepsActiveGrantAllUser(existingUser, undefined, status);
            updatedUser = await this.userRepository.updateById(id, {
                status,
                updated_by: userId,
            });
            if (!updatedUser) {
                throw new NotFoundError("Nguoi dung khong ton tai");
            }
        } else {
            // Serialize against concurrent invariant mutations, write, then
            // re-assert inside the transaction so the loser of a race blocks.
            updatedUser = await runWithGrantAllInvariantLock(async (session) => {
                const updated = await this.userRepository.updateById(
                    id,
                    { status, updated_by: userId },
                    session
                );
                if (!updated) {
                    throw new NotFoundError("Nguoi dung khong ton tai");
                }
                await this.assertKeepsActiveGrantAllUser(
                    existingUser,
                    undefined,
                    status,
                    session
                );
                return updated;
            });
        }

        if (status === false) {
            await this.userRepository.revokeUserSessions(id);
        }

        return updatedUser;
    };

    changeManyUserStatus = async (
        actorInput: any,
        ids: string[],
        status: boolean
    ) => {
        const actor = normalizeActorContext(actorInput);
        const userId = actor.userId;
        const uniqueIds = Array.from(new Set(ids));
        if (userId && uniqueIds.some((id) => userId.toString() === id)) {
            throw new ForbiddenError("Bạn không thể tự khóa trạng thái của chính mình!");
        }

        const repository = this.userRepository as any;
        if (typeof repository.findUsersByIdsWithRoles === "function") {
            const users = await repository.findUsersByIdsWithRoles(uniqueIds);
            if (users.length !== uniqueIds.length) {
                throw new NotFoundError("Mot so nguoi dung khong ton tai");
            }

            if (status === false) {
                const disablingAdminUserIds = users
                    .filter(isActiveGrantAllUser)
                    .map(userIdOf)
                    .filter(Boolean);

                if (disablingAdminUserIds.length > 0) {
                    const remainingAdminUsers =
                        await repository.countActiveUsersWithActiveGrantAllRole({
                            excludeUserIds: disablingAdminUserIds,
                        });

                    if (remainingAdminUsers === 0) {
                        throw new BadRequestError("Khong the lam mat super-admin dang hoat dong cuoi cung");
                    }
                }
            }
        }

        const result = await this.userRepository.updateByIds(uniqueIds, {
            status,
            updated_by: userId,
        });

        if (result.matchedCount !== uniqueIds.length) {
            throw new NotFoundError("Mot so nguoi dung khong ton tai");
        }

        if (status === false && typeof repository.revokeManyUserSessions === "function") {
            await repository.revokeManyUserSessions(uniqueIds);
        }

        return result;
    };

    exportUsers = async (writer?: CsvChunkWriter) => {
        const total = await this.userRepository.count();
        if (total > MAX_CSV_EXPORT_ROWS) {
            throw new BadRequestError(`CSV export exceeds maximum ${MAX_CSV_EXPORT_ROWS} rows`);
        }

        const fields = [
            { label: "ID", value: "id" },
            { label: "Tên tài khoản", value: "username" },
            { label: "Trạng thái", value: "status" },
            { label: "Mã nhân sự", value: "user_code" },
            { label: "Tên", value: "name" },
            { label: "Ảnh đại diện", value: "avatar" },
            { label: "Ngày sinh", value: "dob" },
            { label: "Địa chỉ", value: "address" },
            { label: "Giới tính", value: "gender" },
            { label: "Vai trò", value: "roles" },
            { label: "Người tạo", value: "created_by" },
            { label: "Người cập nhật", value: "updated_by" },
            { label: "Ngày tạo", value: "created_at" },
            { label: "Ngày cập nhật", value: "updated_at" },
        ] as const;

        const rows = async function* (cursor: AsyncIterable<any>) {
            for await (const user of cursor) {
                yield {
                    id: user._id?.toString?.() ?? "",
                    username: user.username ?? "",
                    status: user.status ? "Hoạt động" : "Không hoạt động",
                    user_code: user.detail_user?.user_code ?? "",
                    name: user.detail_user?.name ?? "",
                    avatar: user.detail_user?.avatar ?? "",
                    dob: formatDate(user.detail_user?.dob, false),
                    address: user.detail_user?.address ?? "",
                    gender: formatGender(user.detail_user?.gender) ?? "",
                    roles: user.roles?.map((role: any) => role.name).join(", ") ?? "",
                    created_by: user.created_by?.username ?? "",
                    updated_by: user.updated_by?.username ?? "",
                    created_at: formatDate(user.created_at, false),
                    updated_at: formatDate(user.updated_at, false),
                } satisfies UserExportRow;
            }
        };

        return await writeCsvRows<UserExportRow>(
            fields as any,
            rows(this.userRepository.exportCursor()),
            writer
        );
    };

    private importUsersHardened = async (
        actorInput: any,
        csvData: string
    ) => {
        const actor = normalizeActorContext(actorInput);
        const userId = actor.userId;
        const records = parse(csvData, {
            columns: true,
            skip_empty_lines: true,
            trim: true,
        }) as Record<string, unknown>[];

        if (records.length > MAX_CSV_IMPORT_ROWS) {
            throw new BadRequestError(`CSV khong duoc vuot qua ${MAX_CSV_IMPORT_ROWS} dong`);
        }

        const roleCache = new Map<string, any>();
        const results = {
            totalRecords: records.length,
            successCount: 0,
            failedCount: 0,
            errors: [] as { row: number; error: string }[],
        };

        for (let i = 0; i < records.length; i++) {
            const record = records[i];
            try {
                const hasPasswordColumn = PASSWORD_CSV_HEADERS.some((header) => {
                    const value = record[header];
                    return typeof value === "string" && value.trim().length > 0;
                });
                if (hasPasswordColumn) {
                    throw new Error("CSV khong duoc chua mat khau");
                }

                const username = requireCell(record, ["Ten tai khoan", "TÃªn tÃ i khoáº£n"], "Ten tai khoan");
                const userCode = requireCell(record, ["Ma nhan su", "MÃ£ nhÃ¢n sá»±"], "Ma nhan su");
                const name = requireCell(record, ["Ten", "TÃªn"], "Ten");
                const gender = parseGenderCell(requireCell(record, ["Gioi tinh", "Giá»›i tÃ­nh"], "Gioi tinh"));
                const dob = parseDateCell(readCell(record, ["Ngay sinh", "NgÃ y sinh"]));
                const statusColumnNames = ["Trang thai", "Tráº¡ng thÃ¡i"];
                const statusColumnPresent = hasCell(record, statusColumnNames);
                const status = parseStatusCell(readCell(record, statusColumnNames), "Trang thai");
                const existingUser = await this.userRepository.findUserByUsername(username);

                const roleColumnNames = ["Vai tro", "Vai trÃ²"];
                const roleColumnPresent = hasCell(record, roleColumnNames);
                const roles: any[] = [];
                const roleNames = (roleColumnPresent ? readCell(record, roleColumnNames) : "")
                    .split(",")
                    .map((roleName) => roleName.trim())
                    .filter(Boolean);

                for (const roleName of roleNames) {
                    let role = roleCache.get(roleName);
                    if (!role) {
                        role = await this.roleRepository.findRoleByName(roleName);
                        if (role) {
                            roleCache.set(roleName, role);
                        }
                    }
                    if (!role) {
                        throw new Error("Mot so vai tro khong ton tai");
                    }
                    if (role.status === false) {
                        throw new Error("Mot so vai tro khong hoat dong");
                    }
                    roles.push(role);
                }

                if (!existingUser && roles.length === 0) {
                    throw new Error("Vai tro la bat buoc voi nguoi dung moi");
                }

                if (existingUser && roleColumnPresent && roles.length === 0) {
                    throw new Error("Vai tro khong duoc de trong");
                }

                if (roles.length > 0) {
                    this.assertActorCanAssignRoles(actor, roles);
                }

                const detailUser: Partial<IDetailUser> & {
                    user_code: string;
                    name: string;
                    gender: number;
                } = {
                    user_code: userCode,
                    name,
                    avatar: readCell(record, ["Anh dai dien", "áº¢nh Ä‘áº¡i diá»‡n"]) || undefined,
                    dob,
                    address: readCell(record, ["Dia chi", "Äá»‹a chá»‰"]) || undefined,
                    gender,
                };

                if (existingUser) {
                    this.assertActorCanRunCsvOperation(actor, Permissions.EDIT_USER, "cap nhat nguoi dung");
                    const existingId = existingUser._id.toString();
                    if (roleColumnPresent && actor.userId?.toString?.() === existingId) {
                        throw new ForbiddenError("Ban khong the tu thay doi vai tro cua chinh minh");
                    }

                    if (statusColumnPresent && existingUser.status !== status) {
                        this.assertActorCanRunCsvOperation(
                            actor,
                            Permissions.CHANGE_STATUS_USER,
                            "doi trang thai nguoi dung"
                        );
                    }

                    await this.assertUniqueUserCode(userCode, existingId);

                    const updatePayload = UpdateUserSchema.parse({
                        detail_user: detailUser,
                        ...(roleColumnPresent ? { roles: roles.map((role) => roleIdOf(role)) } : {}),
                    });

                    if (roleColumnPresent) {
                        const existingWithRoles =
                            await this.userRepository.findExtendedUserById(existingId);
                        await this.assertKeepsActiveGrantAllUser(
                            existingWithRoles,
                            roles
                        );
                    }

                    const updateData: any = {
                        detail_user: updatePayload.detail_user,
                        updated_by: userId,
                    };

                    if (statusColumnPresent) {
                        updateData.status = status;
                    }

                    if (roleColumnPresent) {
                        updateData.roles = roles.map((role) => role._id);
                    }

                    await this.userRepository.updateById(existingId, updateData);
                    if (roleColumnPresent || status === false) {
                        await this.userRepository.revokeUserSessions(existingId);
                    }
                } else {
                    this.assertActorCanRunCsvOperation(actor, Permissions.ADD_USER, "tao nguoi dung");
                    await this.assertUniqueUserCode(userCode);

                    const createPayload = CreateUserSchema.parse({
                        username,
                        password: randomBytes(32).toString("hex"),
                        roles: roles.map((role) => roleIdOf(role)),
                        detail_user: detailUser,
                    });

                    const salt = await bcrypt.genSalt(10);
                    const password = await bcrypt.hash(createPayload.password, salt);

                    await this.userRepository.create({
                        username: createPayload.username,
                        password,
                        detail_user: createPayload.detail_user,
                        roles: roles.map((role) => role._id),
                        status,
                        password_reset_required: true,
                        created_by: userId,
                    });
                }

                results.successCount++;
            } catch (error) {
                results.failedCount++;
                if (results.errors.length < MAX_CSV_IMPORT_ERRORS) {
                    results.errors.push({
                        row: i + 1,
                        error: getImportErrorMessage(error),
                    });
                }
            }
        }

        return results;
    };

    importUsers = async (
        userId: any,
        csvData: string
    ) => {
        return this.importUsersHardened(userId, csvData);

    };
}
