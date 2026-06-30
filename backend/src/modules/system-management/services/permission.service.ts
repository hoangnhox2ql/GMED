import { parse } from "csv-parse/sync";
import { z } from "zod";

import BadRequestError from "../../../errors/bad-request.error";
import ConflictError from "../../../errors/conflict.error";
import ForbiddenError from "../../../errors/forbidden.error";
import NotFoundError from "../../../errors/not-found.error";
import { Permissions } from "../../../enums/permissions.enum";
import { formatDate } from "../../../utils/util";
import { FindQuerySchema } from "../../../validation/find-query.validation";
import { RoleRepository } from "../repositories/role.repository";
import { PermissionRepository } from "../repositories/permission.repository";
import { UserRepository } from "../repositories/user.repository";
import {
    ChangePermissionStatusSchema,
    CreatePermissionSchema,
    isPermissionName,
    UpdatePermissionSchema,
} from "../validations/permission.validation";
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
import { ClientSession } from "mongoose";
import { runWithGrantAllInvariantLock } from "../utils/rbac-invariant-transaction.util";

const ACTIVE_STATUS_VALUES = new Set(["hoat dong", "active", "true", "1"]);
const INACTIVE_STATUS_VALUES = new Set(["khong hoat dong", "inactive", "false", "0"]);
const ADMIN_CRITICAL_PERMISSIONS = [
    Permissions.MANAGE_SYSTEM_CONFIG,
    Permissions.ADD_PERMISSION,
    Permissions.EDIT_PERMISSION,
    Permissions.CHANGE_STATUS_PERMISSION,
    Permissions.ADD_ROLE,
    Permissions.EDIT_ROLE,
    Permissions.CHANGE_STATUS_ROLE,
    Permissions.ADD_USER,
    Permissions.EDIT_USER,
    Permissions.CHANGE_STATUS_USER,
];

const normalizeCsvValue = (value: unknown) =>
    String(value ?? "")
        .trim()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/\u0111/g, "d")
        .replace(/đ/g, "d");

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

type PermissionExportRow = {
    id: string;
    name: string;
    description: string;
    status: string;
    created_by: string;
    updated_by: string;
    created_at: string;
    updated_at: string;
};

export class PermissionService {
    private readonly permissionRepository: PermissionRepository;
    private readonly roleRepository: RoleRepository;
    private readonly userRepository: UserRepository;

    constructor() {
        this.permissionRepository = new PermissionRepository();
        this.roleRepository = new RoleRepository();
        this.userRepository = new UserRepository();
    }

    private assertPermissionNameInEnum(name: string) {
        if (!isPermissionName(name)) {
            throw new BadRequestError("Ten quyen phai nam trong Permissions enum");
        }
    }

    private async assertStatusChangeKeepsAdmin(
        permission: any,
        status: boolean,
        session?: ClientSession
    ) {
        if (status === true || !ADMIN_CRITICAL_PERMISSIONS.includes(permission.name)) {
            return;
        }

        const repository = this.userRepository as any;
        const activeGrantAllUsers =
            typeof repository.countActiveUsersWithActiveGrantAllRole === "function"
                ? await repository.countActiveUsersWithActiveGrantAllRole({}, session)
                : await this.roleRepository.countActiveGrantAllExcept(undefined, session);

        if (activeGrantAllUsers > 0) {
            return;
        }

        const remainingAdminPermissions = ADMIN_CRITICAL_PERMISSIONS.filter(
            (name) => name !== permission.name
        );
        const remainingActiveAdminPermissions =
            await this.permissionRepository.countActiveByNames(
                remainingAdminPermissions,
                session
            );

        if (remainingActiveAdminPermissions === 0) {
            throw new BadRequestError("Khong the vo hieu hoa quyen quan tri cuoi cung");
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

    createPermission = async (
        userId: any,
        data: z.infer<typeof CreatePermissionSchema>
    ) => {
        this.assertPermissionNameInEnum(data.name);

        const existingPermission =
            await this.permissionRepository.findPermissionByName(data.name);

        if (existingPermission) {
            throw new ConflictError("Ten quyen da ton tai");
        }

        return await this.permissionRepository.create({
            ...data,
            created_by: userId,
        });
    };

    updatePermission = async (userId: any, id: string, description: string) => {
        const updatedPermission = await this.permissionRepository.updateById(id, {
            description,
            updated_by: userId,
        });

        if (!updatedPermission) {
            throw new NotFoundError("Khong tim thay quyen nay");
        }

        return updatedPermission;
    };

    listAllPermissions = async (query: z.infer<typeof FindQuerySchema>) => {
        const { search, sort, page, limit } =
            withSystemManagementPagination(query);
        const filter = buildSystemManagementTextSearchFilter(search);
        const sortOptions = buildSystemManagementTextSearchSort(
            search,
            buildAllowedSortQuery(sort, [
                "name",
                "status",
                "created_at",
                "updated_at",
            ])
        );
        const total = await this.permissionRepository.count(filter);
        const permissions = await this.permissionRepository.findAll(
            filter,
            sortOptions,
            page,
            limit
        );

        return { total, permissions, page, limit };
    };

    getPermissionById = async (id: string) => {
        const permission = await this.permissionRepository.findById(id);
        if (!permission) {
            throw new NotFoundError("Khong tim thay quyen nay");
        }
        return permission;
    };

    changePermissionStatus = async (
        userId: any,
        id: string,
        status: z.infer<typeof ChangePermissionStatusSchema>["status"]
    ) => {
        const permission = await this.permissionRepository.findById(id);
        if (!permission) {
            throw new NotFoundError("Khong tim thay quyen nay");
        }

        this.assertPermissionNameInEnum(permission.name);

        const isRiskyDeactivation =
            status === false &&
            ADMIN_CRITICAL_PERMISSIONS.includes(permission.name as Permissions);

        if (!isRiskyDeactivation) {
            const updatedPermission = await this.permissionRepository.updateById(
                id,
                { status, updated_by: userId }
            );
            if (!updatedPermission) {
                throw new NotFoundError("Khong tim thay quyen nay");
            }
            return updatedPermission;
        }

        // Serialize against concurrent invariant mutations, write, then
        // re-assert inside the transaction so the loser of a race blocks.
        return await runWithGrantAllInvariantLock(async (session) => {
            const updatedPermission = await this.permissionRepository.updateById(
                id,
                { status, updated_by: userId },
                session
            );
            if (!updatedPermission) {
                throw new NotFoundError("Khong tim thay quyen nay");
            }
            await this.assertStatusChangeKeepsAdmin(permission, status, session);
            return updatedPermission;
        });
    };

    exportPermissions = async (writer?: CsvChunkWriter) => {
        const total = await this.permissionRepository.count();
        if (total > MAX_CSV_EXPORT_ROWS) {
            throw new BadRequestError(`CSV export exceeds maximum ${MAX_CSV_EXPORT_ROWS} rows`);
        }

        const fields = [
            { label: "ID", value: "id" },
            { label: "Tên quyền", value: "name" },
            { label: "Mô tả", value: "description" },
            { label: "Trạng thái", value: "status" },
            { label: "Người tạo", value: "created_by" },
            { label: "Người cập nhật", value: "updated_by" },
            { label: "Ngày tạo", value: "created_at" },
            { label: "Ngày cập nhật", value: "updated_at" },
        ] as const;

        const rows = async function* (cursor: AsyncIterable<any>) {
            for await (const permission of cursor) {
                yield {
                    id: permission._id?.toString?.() ?? "",
                    name: permission.name ?? "",
                    description: permission.description ?? "",
                    status: permission.status ? "Hoạt động" : "Không hoạt động",
                    created_by: permission.created_by?.username ?? "",
                    updated_by: permission.updated_by?.username ?? "",
                    created_at: formatDate(permission.created_at, false),
                    updated_at: formatDate(permission.updated_at, false),
                } satisfies PermissionExportRow;
            }
        };

        return await writeCsvRows<PermissionExportRow>(
            fields as any,
            rows(this.permissionRepository.exportCursor()),
            writer
        );
    };

    importPermissions = async (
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

        const results = {
            totalRecords: records.length,
            successCount: 0,
            failedCount: 0,
            errors: [] as { row: number; error: string }[],
        };

        for (let i = 0; i < records.length; i++) {
            const record = records[i];
            try {
                const name = requireCell(record, ["Tên quyền", "Ten quyen"], "Ten quyen");
                const description = requireCell(record, ["Mô tả", "Mo ta"], "Mo ta");
                const status = parseStatusCell(
                    readCell(record, ["Trạng thái", "Trang thai"]),
                    "Trang thai"
                );

                this.assertPermissionNameInEnum(name);
                if (description.length > 500) {
                    throw new Error("Mo ta khong duoc vuot qua 500 ky tu");
                }

                const existingPermission = await this.permissionRepository.findPermissionByName(name);

                if (existingPermission) {
                    this.assertActorCanRunCsvOperation(
                        actor,
                        Permissions.EDIT_PERMISSION,
                        "cap nhat quyen"
                    );
                    if (existingPermission.status !== status) {
                        this.assertActorCanRunCsvOperation(
                            actor,
                            Permissions.CHANGE_STATUS_PERMISSION,
                            "doi trang thai quyen"
                        );
                    }
                    await this.assertStatusChangeKeepsAdmin(existingPermission, status);
                    await this.permissionRepository.updateById(
                        existingPermission._id.toString(),
                        {
                            description,
                            status,
                            updated_by: userId,
                        }
                    );
                } else {
                    this.assertActorCanRunCsvOperation(
                        actor,
                        Permissions.ADD_PERMISSION,
                        "tao quyen"
                    );
                    await this.permissionRepository.create({
                        name,
                        description,
                        status,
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
