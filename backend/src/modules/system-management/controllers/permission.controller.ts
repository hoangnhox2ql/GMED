import { Request, Response } from "express";

import BadRequestError from "../../../errors/bad-request.error";
import { idSchema } from "../../../validation/objectid.validation";
import { FindQuerySchema } from "../../../validation/find-query.validation";
import { PermissionService } from "../services/permission.service";
import {
    ChangePermissionStatusSchema,
    CreatePermissionSchema,
    UpdatePermissionSchema,
} from "../validations/permission.validation";
import { buildActorContext } from "../utils/actor-context.util";

export class PermissionController {
    private readonly permissionService: PermissionService;

    constructor() {
        this.permissionService = new PermissionService();
    }

    createPermission = async (req: Request, res: Response) => {
        const validatedData = CreatePermissionSchema.parse(req.body);
        const userId = req.userData.userId;
        const permission = await this.permissionService.createPermission(
            userId,
            validatedData
        );

        res.status(201).json({
            message: "Tạo quyền thành công",
            success: true,
            data: permission,
        });
    };

    updatePermission = async (req: Request, res: Response) => {
        const { id } = idSchema.parse(req.params);
        const { description } = UpdatePermissionSchema.parse(req.body);
        const userId = req.userData.userId;

        const updatedPermission = await this.permissionService.updatePermission(
            userId,
            id,
            description
        );

        res.status(200).json({
            message: "Cập nhật quyền thành công",
            success: true,
            data: updatedPermission,
        });
    };

    listAllPermissions = async (req: Request, res: Response) => {
        const validatedQuery = FindQuerySchema.parse(req.query);
        const { total, permissions, page, limit } =
            await this.permissionService.listAllPermissions(validatedQuery);

        res.status(200).json({
            page,
            limit,
            total,
            pages: limit ? Math.ceil(total / limit) : undefined,
            data: permissions,
            success: true,
        });
    };

    getPermissionById = async (req: Request, res: Response) => {
        const { id } = idSchema.parse(req.params);
        const permission = await this.permissionService.getPermissionById(id);

        res.status(200).json({
            data: permission,
            success: true,
        });
    };

    changePermissionStatus = async (req: Request, res: Response) => {
        const validatedData = ChangePermissionStatusSchema.parse(req.body);
        const { id } = idSchema.parse(req.params);
        const userId = req.userData.userId;

        const updatedPermission =
            await this.permissionService.changePermissionStatus(
                userId,
                id,
                validatedData.status
            );

        res.status(200).json({
            message: `${validatedData.status ? "Kích hoạt" : "Hủy kích hoạt"} quyền thành công`,
            success: true,
            data: updatedPermission,
        });
    };

    exportPermissions = async (_req: Request, res: Response) => {
        res.setHeader("Content-Type", "text/csv; charset=utf-8");
        res.attachment(`permissions_${new Date().toISOString()}.csv`);
        let started = false;

        await this.permissionService.exportPermissions((chunk) => {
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

    importPermissions = async (req: Request, res: Response): Promise<void> => {
        if (!req.file) {
            throw new BadRequestError("Khong tim thay file CSV");
        }

        const csvData = req.file.buffer.toString("utf-8");
        const actor = buildActorContext(req.userData);
        const results = await this.permissionService.importPermissions(actor, csvData);

        res.status(200).json({
            success: true,
            message: `Import hoan tat: ${results.successCount}/${results.totalRecords} ban ghi thanh cong`,
            data: results,
        });
    };
}
