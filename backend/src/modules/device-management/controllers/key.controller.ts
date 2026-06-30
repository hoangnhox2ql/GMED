import { Request, Response } from "express";

import { KeyService } from "../services/key.service";

import {
    CreateKeySchema,
    ExtendKeySchema,
    FindKeyQuerySchema,
} from "../validations/key.validation";
import { idSchema } from "../../../validation/objectid.validation";

export class KeyController {
    private readonly keyService: KeyService;

    constructor() {
        this.keyService = new KeyService();
    }

    createKey = async (req: Request, res: Response) => {
        const { quantity } = CreateKeySchema.parse(req.body);
        const userId = req.userData.userId;

        const keys = await this.keyService.createKey(userId, quantity);

        res.status(201).json({ success: true, data: keys });
    };

    listAllKeys = async (req: Request, res: Response) => {
        const validatedQuery = FindKeyQuerySchema.parse(req.query);

        const { total, keys } = await this.keyService.listAllKeys(
            validatedQuery
        );

        const { page, limit } = validatedQuery;

        res.status(200).json({
            page,
            limit,
            total,
            pages: limit ? Math.ceil(total / limit) : undefined,
            data: keys,
            success: true,
        });
    };

    extendKey = async (req: Request, res: Response) => {
        const { id } = idSchema.parse(req.params);
        const { additional_days } = ExtendKeySchema.parse(req.body);
        const userId = req.userData.userId;

        await this.keyService.extendKey(userId, id, additional_days);

        res.status(200).json({
            message: "Gia hạn key thành công",
            days: additional_days ? additional_days : "theo cấu hình hệ thống",
        });
    };

    deleteKey = async (req: Request, res: Response) => {
        const { id } = idSchema.parse(req.params);

        await this.keyService.deleteKey(id);

        res.status(200).json({
            message: "Xóa key thành công",
        });
    };
}
