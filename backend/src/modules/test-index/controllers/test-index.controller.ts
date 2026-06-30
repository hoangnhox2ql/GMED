import { Request, Response } from "express";

import { TestIndexService } from "../services/test-index.service";

import { idSchema } from "../../../validation/objectid.validation";
import {
    CreateTestIndexSchema,
    FindTestIndexQuerySchema,
    UpdateTestIndexSchema,
} from "../validations/test-index.validation";

export class TestIndexController {
    private readonly testIndexService: TestIndexService;

    constructor() {
        this.testIndexService = new TestIndexService();
    }

    listAllTestIndices = async (req: Request, res: Response) => {
        const validatedQuery = FindTestIndexQuerySchema.parse(req.query);

        const { total, testIndices } =
            await this.testIndexService.listAllTestIndices(validatedQuery);

        const { page, limit } = validatedQuery;

        res.status(200).json({
            page,
            limit,
            total,
            pages: limit ? Math.ceil(total / limit) : undefined,
            data: testIndices,
            success: true,
        });
    };

    getTestIndexById = async (req: Request, res: Response) => {
        const { id } = idSchema.parse(req.params);

        const testIndex = await this.testIndexService.getTestIndexById(id);

        res.status(200).json({
            data: testIndex,
            success: true,
        });
    };

    createTestIndex = async (req: Request, res: Response) => {
        const userId = req.userData.userId;
        const data = CreateTestIndexSchema.parse(req.body);

        await this.testIndexService.createTestIndex(userId, data);

        res.status(201).json({
            message: "Chỉ số xét nghiệm đã được tạo",
        });
    };

    updateTestIndexById = async (req: Request, res: Response) => {
        const userId = req.userData.userId;
        const { id } = idSchema.parse(req.params);
        const data = UpdateTestIndexSchema.parse(req.body);

        await this.testIndexService.updateTestIndexById(userId, id, data);

        res.status(200).json({
            message: "Chỉ số xét nghiệm đã được cập nhật",
        });
    };

    deleteTestIndexById = async (req: Request, res: Response) => {
        const { id } = idSchema.parse(req.params);

        await this.testIndexService.deleteTestIndexById(id);

        res.status(200).json({
            message: "Chỉ số xét nghiệm đã được xóa",
        });
    };
}
