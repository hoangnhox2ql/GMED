import { Request, Response } from "express";

import BadRequestError from "../../../errors/bad-request.error";
import { idSchema } from "../../../validation/objectid.validation";
import { RoleService } from "../services/role.service";
import { UserService } from "../services/user.service";
import {
    ChangeManyUserStatusSchema,
    ChangeUserStatusSchema,
    CreateUserSchema,
    FindUserQuerySchema,
    UpdateUserSchema,
} from "../validations/user.validation";
import { buildActorContext } from "../utils/actor-context.util";

export class UserController {
    private readonly userService: UserService;
    private readonly roleService: RoleService;

    constructor() {
        this.userService = new UserService();
        this.roleService = new RoleService();
    }

    createUser = async (req: Request, res: Response) => {
        const validatedData = CreateUserSchema.parse(req.body);
        const actor = buildActorContext(req.userData);
        const newUser = await this.userService.createUser(actor, validatedData);

        res.status(201).json({
            message: "User created successfully",
            success: true,
            data: newUser,
        });
    };

    getUserById = async (req: Request, res: Response) => {
        const { id } = idSchema.parse(req.params);
        const user = await this.userService.getUserById(id);

        res.status(200).json({
            data: user,
            success: true,
        });
    };

    listAllUsers = async (req: Request, res: Response) => {
        const validatedQuery = FindUserQuerySchema.parse(req.query);
        const { total, users, page, limit } = await this.userService.listAllUsers(validatedQuery);

        res.status(200).json({
            page,
            limit,
            total,
            pages: limit ? Math.ceil(total / limit) : undefined,
            data: users,
            success: true,
        });
    };

    updateUser = async (req: Request, res: Response) => {
        const validatedData = UpdateUserSchema.parse(req.body);
        const { id } = idSchema.parse(req.params);
        const actor = buildActorContext(req.userData);
        const updatedUser = await this.userService.updateUser(
            actor,
            id,
            validatedData
        );

        res.status(200).json({
            message: "Cap nhat nguoi dung thanh cong",
            success: true,
            data: updatedUser,
        });
    };

    changeUserStatus = async (req: Request, res: Response) => {
        const validatedData = ChangeUserStatusSchema.parse(req.body);
        const { id } = idSchema.parse(req.params);
        const actor = buildActorContext(req.userData);
        const updatedUser = await this.userService.changeUserStatus(
            actor,
            id,
            validatedData.status
        );

        res.status(200).json({
            message: `${validatedData.status ? "Kich hoat" : "Huy kich hoat"} nguoi dung thanh cong`,
            success: true,
            data: updatedUser,
        });
    };

    changeManyUserStatus = async (req: Request, res: Response) => {
        const validatedData = ChangeManyUserStatusSchema.parse(req.body);
        const { userIds, status } = validatedData;
        const actor = buildActorContext(req.userData);
        const updatedUsers = await this.userService.changeManyUserStatus(
            actor,
            userIds,
            status
        );

        res.status(200).json({
            message: `${status ? "Kich hoat" : "Huy kich hoat"} nhieu nguoi dung thanh cong`,
            success: true,
            data: updatedUsers,
        });
    };

    exportUsers = async (_req: Request, res: Response): Promise<void> => {
        res.setHeader("Content-Type", "text/csv; charset=utf-8");
        res.attachment(`users_${new Date().toISOString()}.csv`);
        let started = false;

        await this.userService.exportUsers((chunk) => {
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

    importUsers = async (req: Request, res: Response): Promise<void> => {
        if (!req.file) {
            throw new BadRequestError("Khong tim thay file CSV");
        }

        const csvData = req.file.buffer.toString("utf-8");
        const actor = buildActorContext(req.userData);
        const results = await this.userService.importUsers(actor, csvData);

        res.status(200).json({
            success: true,
            message: `Import hoan tat: ${results.successCount}/${results.totalRecords} ban ghi thanh cong`,
            data: results,
        });
    };
}
