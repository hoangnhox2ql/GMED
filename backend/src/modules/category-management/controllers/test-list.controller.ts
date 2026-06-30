import { Request, Response } from "express";

import { TestListService } from "../services/test-list.service";

import {
    CreateTestListSchema,
    FindTestListQuerySchema,
    UpdateTestListSchema,
} from "../validations/test-list.validation";
import { FindQuerySchema } from "../../../validation/find-query.validation";
import { idSchema } from "../../../validation/objectid.validation";

export class TestListController {
    private readonly testListService: TestListService;

    constructor() {
        this.testListService = new TestListService();
    }

    listAllTestLists = async (req: Request, res: Response) => {
        const validatedQuery = FindTestListQuerySchema.parse(req.query);

        const { total, testLists } =
            await this.testListService.listAllTestLists(validatedQuery);

        const { page, limit } = validatedQuery;

        res.status(200).json({
            page,
            limit,
            total,
            pages: limit ? Math.ceil(total / limit) : undefined,
            data: testLists,
            success: true,
        });
    };

    getTestListById = async (req: Request, res: Response) => {
        const { id } = idSchema.parse(req.params);

        const testList = await this.testListService.getTestListById(id);

        res.status(200).json({
            data: testList,
            success: true,
        });
    };

    createTestList = async (req: Request, res: Response) => {
        const validatedData = CreateTestListSchema.parse(req.body);
        const userId = req.userData.userId;

        await this.testListService.createTestList(userId, validatedData);

        res.status(201).json({
            message: "Dịch vụ xét nghiệm đã được tạo",
        });
    };

    updateTestListById = async (req: Request, res: Response) => {
        const userId = req.userData.userId;
        const { id } = idSchema.parse(req.params);
        const validatedData = UpdateTestListSchema.parse(req.body);

        await this.testListService.updateTestListById(
            userId,
            id,
            validatedData
        );

        res.status(200).json({
            message: "Dịch vụ xét nghiệm đã được cập nhật",
        });
    };

    deleteTestListById = async (req: Request, res: Response) => {
        const { id } = idSchema.parse(req.params);

        await this.testListService.deleteTestListById(id);

        res.status(200).json({
            message: "Dịch vụ xét nghiệm đã được xóa",
        });
    };
}
