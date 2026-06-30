import { ClientSession, Types } from "mongoose";
import { parse } from "csv-parse/sync";
import { z } from "zod";

import BadRequestError from "../../../errors/bad-request.error";
import ConflictError from "../../../errors/conflict.error";
import ForbiddenError from "../../../errors/forbidden.error";
import NotFoundError from "../../../errors/not-found.error";
import { Permissions } from "../../../enums/permissions.enum";
import { formatDate } from "../../../utils/util";
import { ADMIN_CRITICAL_PERMISSION_SET } from "../constants/admin-permissions.constant";
import { PermissionRepository } from "../repositories/permission.repository";
import { RoleRepository } from "../repositories/role.repository";
import { UserRepository } from "../repositories/user.repository";
import {
    ChangeRoleStatusSchema,
    CreateRoleSchema,
    FindRoleQuerySchema,
    UpdateRoleSchema,
} from "../validations/role.validation";
import { isPermissionName } from "../validations/permission.validation";
import {
    CsvChunkWriter,
    MAX_CSV_EXPORT_ROWS,
    writeCsvRows,
} from "../utils/csv-export.util";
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

const ACTIVE_STATUS_VALUES = new Set(["hoat dong", "active", "true", "1"]);
const INACTIVE_STATUS_VALUES = new Set(["khong hoat dong", "inactive", "false", "0"]);
const YES_VALUES = new Set(["co", "yes", "true", "1"]);
const NO_VALUES = new Set(["khong", "no", "false", "0", ""]);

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

const parseBooleanCell = (value: string, label: string, defaultValue = false) => {
    if (!value) {
        return defaultValue;
    }

    const normalized = normalizeCsvValue(value);
    if (YES_VALUES.has(normalized)) return true;
    if (NO_VALUES.has(normalized)) return false;

    throw new Error(`${label} khong hop le`);
};

type RoleExportRow = {
    id: string;
    name: string;
    description: string;
    grant_all: string;
    status: string;
    permissions: string;
    created_by: string;
    updated_by: string;
    created_at: string;
    updated_at: string;
};

export class RoleService {
    private readonly roleRepository: RoleRepository;
    private readonly permissionRepository: PermissionRepository;
    private readonly userRepository: UserRepository;

    constructor() {
        this.roleRepository = new RoleRepository();
        this.permissionRepository = new PermissionRepository();
        this.userRepository = new UserRepository();
    }

    private assertCanMutateGrantAll(
        actorCanGrantAll: boolean,
        currentGrantAll: boolean,
        requestedGrantAll?: boolean
    ) {
        if (currentGrantAll && !actorCanGrantAll) {
            throw new ForbiddenError("Chi super-admin moi duoc thay doi grant_all role");
        }

        if (requestedGrantAll === undefined || requestedGrantAll === currentGrantAll) {
            return;
        }

        if (!actorCanGrantAll) {
            throw new ForbiddenError("Chi super-admin moi duoc thay doi grant_all role");
        }
    }

    private async assertKeepsActiveGrantAllRole(
        role: any,
        requestedGrantAll?: boolean,
        requestedStatus?: boolean,
        session?: ClientSession
    ) {
        const roleId = role._id?.toString?.() ?? role.id?.toString?.();
        const currentIsActiveGrantAll = role.grant_all === true && role.status !== false;
        const nextGrantAll = requestedGrantAll ?? (role.grant_all === true);
        const nextStatus = requestedStatus ?? (role.status !== false);
        const nextIsActiveGrantAll = nextGrantAll && nextStatus;

        if (!currentIsActiveGrantAll || nextIsActiveGrantAll) {
            return;
        }

        const repository = this.userRepository as any;
        const remainingActiveAdminUsers =
            typeof repository.countActiveUsersWithActiveGrantAllRole === "function"
                ? await repository.countActiveUsersWithActiveGrantAllRole({
                    excludeRoleIds: roleId ? [roleId] : [],
                }, session)
                : await this.roleRepository.countActiveGrantAllExcept(roleId, session);

        if (remainingActiveAdminUsers === 0) {
            throw new BadRequestError("Khong the vo hieu hoa super-admin cuoi cung dang hoat dong");
        }
    }

    private async validatePermissionIds(permissionIds: string[]) {
        const repository = this.permissionRepository as any;
        const permissions =
            typeof repository.findActivePermissionsByIds === "function"
                ? await repository.findActivePermissionsByIds(permissionIds)
                : await this.permissionRepository.findByIds(permissionIds);
        if (permissions.length !== permissionIds.length) {
            throw new BadRequestError("Mot so quyen khong ton tai hoac khong hoat dong");
        }
        return permissions;
    }

    private assertActorCanUsePermissions(actor: ActorContext, permissions: any[]) {
        if (actor.grantAll) {
            return;
        }

        const containsCriticalPermission = permissions.some((permission) =>
            ADMIN_CRITICAL_PERMISSION_SET.has(permission.name)
        );

        if (containsCriticalPermission) {
            throw new ForbiddenError("Chi super-admin moi duoc gan quyen quan tri nhay cam");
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

    createRole = async (
        userId: any,
        data: z.infer<typeof CreateRoleSchema>,
        actorInput: any = false
    ) => {
        const actor = normalizeActorContext(actorInput);
        if (data.grant_all === true && !actor.grantAll) {
            throw new ForbiddenError("Chi super-admin moi duoc tao grant_all role");
        }

        const existingRole = await this.roleRepository.findRoleByName(data.name);
        if (existingRole) {
            throw new ConflictError(`Vai tro "${data.name}" da ton tai trong he thong`);
        }

        return await this.roleRepository.create({
            ...data,
            created_by: userId,
        });
    };

    listAllRoles = async (query: z.infer<typeof FindRoleQuerySchema>) => {
        const { search, sort, page, limit, status } =
            withSystemManagementPagination(query);

        const filter = buildSystemManagementTextSearchFilter(search, { status });
        const sortOptions = buildSystemManagementTextSearchSort(
            search,
            buildAllowedSortQuery(sort, [
                "name",
                "status",
                "grant_all",
                "created_at",
                "updated_at",
            ])
        );
        const total = await this.roleRepository.count(filter);
        const roles = await this.roleRepository.findAll(filter, sortOptions, page, limit);

        return { total, roles, page, limit };
    };

    getRoleById = async (id: string) => {
        return await this.roleRepository.findById(id);
    };

    updateRole = async (
        userId: any,
        id: string,
        data: z.infer<typeof UpdateRoleSchema>,
        actorInput: any = false
    ) => {
        const actor = normalizeActorContext(actorInput);
        const existingRole = await this.roleRepository.findById(id);
        if (!existingRole) {
            throw new NotFoundError("Vai tro khong ton tai");
        }

        this.assertCanMutateGrantAll(actor.grantAll, existingRole.grant_all === true, data.grant_all);

        if (data.permissions) {
            const permissions = await this.validatePermissionIds(data.permissions);
            this.assertActorCanUsePermissions(actor, permissions);
        }

        const isRiskyGrantAllRemoval =
            data.grant_all === false &&
            existingRole.grant_all === true &&
            existingRole.status !== false;

        if (!isRiskyGrantAllRemoval) {
            await this.assertKeepsActiveGrantAllRole(existingRole, data.grant_all);
            const updatedRole = await this.roleRepository.updateById(id, {
                ...data,
                updated_by: userId,
            });
            if (!updatedRole) {
                throw new NotFoundError("Vai tro khong ton tai");
            }
            return updatedRole;
        }

        return await runWithGrantAllInvariantLock(async (session) => {
            const updatedRole = await this.roleRepository.updateById(
                id,
                { ...data, updated_by: userId },
                session
            );
            if (!updatedRole) {
                throw new NotFoundError("Vai tro khong ton tai");
            }
            await this.assertKeepsActiveGrantAllRole(
                existingRole,
                data.grant_all,
                undefined,
                session
            );
            return updatedRole;
        });
    };

    changeRoleStatus = async (userId: any, id: string, status: boolean, actorInput: any = false) => {
        const actor = normalizeActorContext(actorInput);
        const existingRole = await this.roleRepository.findById(id);
        if (!existingRole) {
            throw new NotFoundError("Vai tro khong ton tai");
        }

        if (existingRole.grant_all === true && !actor.grantAll) {
            throw new ForbiddenError("Chi super-admin moi duoc doi trang thai grant_all role");
        }

        const isRiskyDeactivation =
            status === false &&
            existingRole.grant_all === true &&
            existingRole.status !== false;

        if (!isRiskyDeactivation) {
            await this.assertKeepsActiveGrantAllRole(existingRole, undefined, status);
            const updatedRole = await this.roleRepository.updateById(id, {
                status,
                updated_by: userId,
            });
            if (!updatedRole) {
                throw new NotFoundError("Vai tro khong ton tai");
            }
            return updatedRole;
        }

        return await runWithGrantAllInvariantLock(async (session) => {
            const updatedRole = await this.roleRepository.updateById(
                id,
                { status, updated_by: userId },
                session
            );
            if (!updatedRole) {
                throw new NotFoundError("Vai tro khong ton tai");
            }
            await this.assertKeepsActiveGrantAllRole(
                existingRole,
                undefined,
                status,
                session
            );
            return updatedRole;
        });
    };

    exportRoles = async (writer?: CsvChunkWriter) => {
        const total = await this.roleRepository.count();
        if (total > MAX_CSV_EXPORT_ROWS) {
            throw new BadRequestError(`CSV export exceeds maximum ${MAX_CSV_EXPORT_ROWS} rows`);
        }

        const fields = [
            { label: "ID", value: "id" },
            { label: "Tên vai trò", value: "name" },
            { label: "Mô tả", value: "description" },
            { label: "Cấp tất cả quyền", value: "grant_all" },
            { label: "Trạng thái", value: "status" },
            { label: "Các quyền", value: "permissions" },
            { label: "Người tạo", value: "created_by" },
            { label: "Người cập nhật", value: "updated_by" },
            { label: "Ngày tạo", value: "created_at" },
            { label: "Ngày cập nhật", value: "updated_at" },
        ] as const;

        const rows = async function* (cursor: AsyncIterable<any>) {
            for await (const role of cursor) {
                yield {
                    id: role._id?.toString?.() ?? "",
                    name: role.name ?? "",
                    description: role.description ?? "",
                    grant_all: role.grant_all ? "Có" : "Không",
                    status: role.status ? "Hoạt động" : "Không hoạt động",
                    permissions: role.permissions?.map((p: any) => p.name).join(", ") ?? "",
                    created_by: role.created_by?.username ?? "",
                    updated_by: role.updated_by?.username ?? "",
                    created_at: formatDate(role.created_at, false),
                    updated_at: formatDate(role.updated_at, false),
                } satisfies RoleExportRow;
            }
        };

        return await writeCsvRows<RoleExportRow>(
            fields as any,
            rows(this.roleRepository.exportCursorWithPermissions()),
            writer
        );
    };

    importRoles = async (
        userId: any,
        csvData: string,
        actorInput: any = false
    ) => {
        const actor = normalizeActorContext(actorInput);
        const records = parse(csvData, {
            columns: true,
            skip_empty_lines: true,
            trim: true,
        }) as Record<string, unknown>[];

        const results = {
            totalRecords: records.length,
            successCount: 0,
            failedCount: 0,
            errors: [] as { row: number; error: string }[],
        };

        for (let i = 0; i < records.length; i++) {
            const record = records[i];
            try {
                const name = requireCell(record, ["Ten vai tro", "Tên vai trò"], "Ten vai tro");
                if (name.length > 120) {
                    throw new Error("Ten vai tro khong duoc vuot qua 120 ky tu");
                }

                const description = readCell(record, ["Mo ta", "Mô tả"]);
                if (description.length > 500) {
                    throw new Error("Mo ta khong duoc vuot qua 500 ky tu");
                }

                const grantAll = parseBooleanCell(
                    readCell(record, ["Cap tat ca quyen", "Cấp tất cả quyền"]),
                    "Cap tat ca quyen"
                );
                const status = parseStatusCell(
                    readCell(record, ["Trang thai", "Trạng thái"]),
                    "Trang thai"
                );

                const permissionColumnNames = ["Cac quyen", "Các quyền"];
                const permissionColumnPresent = hasCell(record, permissionColumnNames);
                const permissionIds: Types.ObjectId[] = [];
                const permissions: any[] = [];
                const permissionNames = (permissionColumnPresent ? readCell(record, permissionColumnNames) : "")
                    .split(",")
                    .map((permissionName) => permissionName.trim())
                    .filter(Boolean);

                for (const permissionName of permissionNames) {
                    if (!isPermissionName(permissionName)) {
                        throw new Error("Mot so quyen khong ton tai");
                    }

                    const permission = await this.permissionRepository.findPermissionByName(permissionName);
                    if (!permission) {
                        throw new Error("Mot so quyen khong ton tai");
                    }

                    if (permission.status === false) {
                        throw new Error("Mot so quyen khong hoat dong");
                    }

                    permissions.push(permission);
                    permissionIds.push(permission._id);
                }

                if (permissions.length > 0) {
                    this.assertActorCanUsePermissions(actor, permissions);
                }

                const existingRole = await this.roleRepository.findRoleByName(name);
                this.assertCanMutateGrantAll(
                    actor.grantAll,
                    existingRole?.grant_all === true,
                    grantAll
                );

                if (existingRole) {
                    this.assertActorCanRunCsvOperation(actor, Permissions.EDIT_ROLE, "cap nhat vai tro");
                    if (existingRole.status !== status) {
                        this.assertActorCanRunCsvOperation(
                            actor,
                            Permissions.CHANGE_STATUS_ROLE,
                            "doi trang thai vai tro"
                        );
                    }
                    await this.assertKeepsActiveGrantAllRole(existingRole, grantAll, status);
                    await this.roleRepository.updateById(existingRole._id.toString(), {
                        description,
                        grant_all: grantAll,
                        status,
                        ...(permissionColumnPresent ? { permissions: permissionIds } : {}),
                        updated_by: userId,
                    });
                } else {
                    this.assertActorCanRunCsvOperation(actor, Permissions.ADD_ROLE, "tao vai tro");
                    await this.roleRepository.create({
                        name,
                        description,
                        grant_all: grantAll,
                        status,
                        permissions: permissionIds,
                        created_by: userId,
                    });
                }
                results.successCount++;
            } catch (error) {
                results.failedCount++;
                results.errors.push({
                    row: i + 1,
                    error: error instanceof Error ? error.message : "Loi khong xac dinh",
                });
            }
        }

        return results;
    };
}
