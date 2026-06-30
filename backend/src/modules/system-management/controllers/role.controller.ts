import { Request, Response } from "express";

import BadRequestError from "../../../errors/bad-request.error";
import NotFoundError from "../../../errors/not-found.error";
import { idSchema } from "../../../validation/objectid.validation";
import { RoleService } from "../services/role.service";
import {
    ChangeRoleStatusSchema,
    CreateRoleSchema,
    FindRoleQuerySchema,
    UpdateRoleSchema,
} from "../validations/role.validation";
import { buildActorContext } from "../utils/actor-context.util";

export class RoleController {
    private readonly roleService: RoleService;

    constructor() {
        this.roleService = new RoleService();
    }

    createRole = async (req: Request, res: Response) => {
        const validatedData = CreateRoleSchema.parse(req.body);
        const userId = req.userData?.userId;
        const actor = buildActorContext(req.userData);

        const role = await this.roleService.createRole(
            userId,
            validatedData,
            actor
        );

        res.status(201).json({
            message: "Tạo vai trò thành công",
            success: true,
            data: role,
        });
    };

    listAllRoles = async (req: Request, res: Response) => {
        const validatedQuery = FindRoleQuerySchema.parse(req.query);
        const { total, roles, page, limit } = await this.roleService.listAllRoles(validatedQuery);
        const { status, search } = validatedQuery;

        res.status(200).json({
            page,
            limit,
            status,
            search,
            total,
            pages: limit ? Math.ceil(total / limit) : undefined,
            data: roles,
            success: true,
        });
    };

    getRoleById = async (req: Request, res: Response) => {
        const { id } = idSchema.parse(req.params);
        const role = await this.roleService.getRoleById(id);
        if (!role) {
            throw new NotFoundError("Khong tim thay vai tro nao voi ID nay");
        }

        res.status(200).json({
            data: role,
            success: true,
        });
    };

    updateRole = async (req: Request, res: Response) => {
        const validatedData = UpdateRoleSchema.parse(req.body);
        const { id } = idSchema.parse(req.params);
        const userId = req.userData?.userId;
        const actor = buildActorContext(req.userData);

        const updatedRole = await this.roleService.updateRole(
            userId,
            id,
            validatedData,
            actor
        );

        res.status(200).json({
            message: "Cập nhật vai trò thành công",
            success: true,
            data: updatedRole,
        });
    };

    changeRoleStatus = async (req: Request, res: Response) => {
        const validatedData = ChangeRoleStatusSchema.parse(req.body);
        const { id } = idSchema.parse(req.params);
        const { status } = validatedData;
        const userId = req.userData?.userId;
        const actor = buildActorContext(req.userData);

        const updatedRole = await this.roleService.changeRoleStatus(
            userId,
            id,
            status,
            actor
        );

        res.status(200).json({
            message: `${status ? "Kích hoạt" : "Hủy kích hoạt"} vai trò thành công`,
            success: true,
            data: updatedRole,
        });
    };

    exportRoles = async (_req: Request, res: Response): Promise<void> => {
        res.setHeader("Content-Type", "text/csv; charset=utf-8");
        res.attachment(`roles_${new Date().toISOString()}.csv`);
        let started = false;

        await this.roleService.exportRoles((chunk) => {
            if (!started) {
                res.write("\ufeff");
                started = true;
            }
            res.write(chunk);
        });

        if (!started) {
            res.write("\ufeff");
        }
        res.end();
    };

    importRoles = async (req: Request, res: Response): Promise<void> => {
        if (!req.file) {
            throw new BadRequestError("Khong tim thay file CSV");
        }

        const csvData = req.file.buffer.toString("utf-8");
        const userId = req.userData.userId;
        const actor = buildActorContext(req.userData);

        const results = await this.roleService.importRoles(
            userId,
            csvData,
            actor
        );

        res.status(200).json({
            success: true,
            message: `Import hoan tat: ${results.successCount}/${results.totalRecords} ban ghi thanh cong`,
            data: results,
        });
    };
}
