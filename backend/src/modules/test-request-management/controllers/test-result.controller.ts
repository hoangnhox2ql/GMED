import { Request, Response } from "express";

import { TestResultService } from "../services/test-result.service";

import {
    CreateTestResult,
    FindTestResultsGroupsQuerySchema,
    UpdateResultValueSchema,
} from "../validations/test-result.validation";
import { idSchema } from "../../../validation/objectid.validation";

export class TestResultController {
    private readonly testResultService: TestResultService;

    constructor() {
        this.testResultService = new TestResultService();
    }

    createTestResult = async (req: Request, res: Response) => {
        const data = CreateTestResult.parse(req.body);

        const { userId, username } = req.userData;

        await this.testResultService.createTestResult(userId, username, data);

        res.status(201).json({
            message: "Tạo kết quả xét nghiệm thành công",
        });
    };

    listAllTestResults = async (req: Request, res: Response) => {
        const query = FindTestResultsGroupsQuerySchema.parse(req.query);

        const { total, data } = await this.testResultService.listAllTestResults(
            query
        );

        const { page, limit } = query;

        res.status(200).json({
            page,
            limit,
            total,
            pages: limit ? Math.ceil(total / limit) : undefined,
            data: data,
        });
    };

    updateLabIndicatorValues = async (req: Request, res: Response) => {
        const { id } = idSchema.parse(req.params);
        const data = UpdateResultValueSchema.parse(req.body);
        const { userId, username } = req.userData;

        await this.testResultService.updateLabIndicatorValues(
            userId,
            username,
            id,
            data
        );

        res.status(200).json({
            message: "Cập nhật các chỉ số thành công",
        });
    };
}
