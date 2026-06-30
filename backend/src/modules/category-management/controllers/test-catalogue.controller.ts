import { Request, Response } from "express";

import { TestCatalogueService } from "../services/test-catalogue.service";

import { idSchema } from "../../../validation/objectid.validation";
import {
    CreateTestCatalogueSchema,
    FindTestCatalogueQuerySchema,
    UpdateTestCatalogueSchema,
} from "../validations/test-catalogue.validation";

export class TestCatalogueController {
    private readonly testCatalogueService: TestCatalogueService;

    constructor() {
        this.testCatalogueService = new TestCatalogueService();
    }

    listAllTestCatalogues = async (req: Request, res: Response) => {
        const validatedQuery = FindTestCatalogueQuerySchema.parse(req.query);

        const { total, testCatalogues } =
            await this.testCatalogueService.listAllTestCatalogues(
                validatedQuery
            );

        const { page, limit } = validatedQuery;

        res.status(200).json({
            page,
            limit,
            total,
            pages: limit ? Math.ceil(total / limit) : undefined,
            data: testCatalogues,
            success: true,
        });
    };

    getTestCatalogueById = async (req: Request, res: Response) => {
        const { id } = idSchema.parse(req.params);

        const testCatalogue =
            await this.testCatalogueService.getTestCatalogueById(id);

        res.status(200).json({
            data: testCatalogue,
            success: true,
        });
    };

    createTestCatalogue = async (req: Request, res: Response) => {
        const userId = req.userData.userId;
        const data = CreateTestCatalogueSchema.parse(req.body);

        await this.testCatalogueService.createTestCatalogue(userId, data);

        res.status(201).json({
            message: "Danh mục dịch vụ đã được tạo",
        });
    };

    updateTestCatalogueById = async (req: Request, res: Response) => {
        const userId = req.userData.userId;
        const { id } = idSchema.parse(req.params);
        const data = UpdateTestCatalogueSchema.parse(req.body);

        await this.testCatalogueService.updateTestCatalogueById(
            userId,
            id,
            data
        );

        res.status(200).json({
            message: "Danh mục dịch vụ đã được cập nhật",
        });
    };

    deleteTestCatalogueById = async (req: Request, res: Response) => {
        const { id } = idSchema.parse(req.params);

        await this.testCatalogueService.deleteTestCatalogueById(id);

        res.status(200).json({
            message: "Danh mục dịch vụ đã được xóa",
        });
    };
}
