import { Request, Response } from "express";

import { TestRequestService } from "../services/test-request.service";

import {
    CreateTestRequestFromHISSchema,
    CreateTestRequestSchema,
    FindTestRequestQuerySchema,
    TestRequestIdAndSampleIdSchema,
    SampleCodeSchema,
    TestRequestStatsQuerySchema,
    TestServicesRatioQuerySchema,
    CancelTestListSchema,
} from "../validations/test-request.validation";
import { UpdateTestRequestSchema } from "../validations/update-test-request.validation";
import { idSchema } from "../../../validation/objectid.validation";
import { SampleService } from "../../sample-management/services/sample.service";

export class TestRequestController {
    private readonly testRequestService: TestRequestService;
    private readonly sampleService: SampleService;

    constructor() {
        this.testRequestService = new TestRequestService();
        this.sampleService = new SampleService();
    }

    createTestRequest = async (req: Request, res: Response) => {
        const validatedData = CreateTestRequestSchema.parse(req.body);

        const userId = req.userData.userId;
        const userName = req.userData.username;

        await this.testRequestService.createTestRequest(
            userId,
            userName,
            validatedData
        );

        res.status(201).json({
            success: true,
            message: "Chỉ định xét nghiệm đã được tạo thành công",
        });
    };

    createTestRequestFromHIS = async (req: Request, res: Response) => {
        const validatedData = CreateTestRequestFromHISSchema.parse(req.body);

        await this.testRequestService.createTestRequestFromHIS(validatedData);

        res.status(201).json({
            success: true,
            message: "Chỉ định xét nghiệm đã được tạo thành công từ HIS",
        });
    };

    listAllTestRequests = async (req: Request, res: Response) => {
        const validatedQuery = FindTestRequestQuerySchema.parse(req.query);

        const { total, testRequests } =
            await this.testRequestService.listAllTestRequests(validatedQuery);

        const { page, limit } = validatedQuery;

        res.status(200).json({
            page,
            limit,
            total,
            pages: limit ? Math.ceil(total / limit) : undefined,
            data: testRequests,
            success: true,
        });
    };

    getTestRequest = async (req: Request, res: Response) => {
        const { id } = idSchema.parse(req.params);

        const testRequest = await this.testRequestService.getTestRequestById(
            id
        );

        res.status(200).json({
            data: testRequest,
        });
    };

    getTestRequestDetails = async (req: Request, res: Response) => {
        const { id } = idSchema.parse(req.params);

        const testRequestDetails =
            await this.testRequestService.getTestRequestDetails(id);

        res.status(200).json({
            data: testRequestDetails,
        });
    };

    getTestRequestDetailsWithSample = async (req: Request, res: Response) => {
        const { sampleCode } = SampleCodeSchema.parse(req.params);

        const testRequestDetailsWithSample =
            await this.testRequestService.getTestRequestDetailsWithSample(
                sampleCode
            );

        res.status(200).json({
            data: testRequestDetailsWithSample,
        });
    };

    exportDoc = async (req: Request, res: Response) => {
        const { id } = idSchema.parse(req.params);
        const format = (req.query.format as "pdf" | "docx") || "docx";

        // Gọi service tạo file
        const { fileName, buffer } = await this.testRequestService.exportDoc(
            id,
            format === "pdf"
        );

        // Header phù hợp theo định dạng
        if (format === "pdf") {
            res.setHeader("Content-Type", "application/pdf");
            res.setHeader(
                "Content-Disposition",
                `inline; filename="${fileName}.pdf"`
            );
        } else {
            res.setHeader(
                "Content-Type",
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            );
            res.setHeader(
                "Content-Disposition",
                `inline; filename="${fileName}.docx"`
            );
        }

        res.send(buffer);
    };

    countTestRequestsToday = async (req: Request, res: Response) => {
        const count = await this.testRequestService.countTestRequestsToday();

        res.status(200).json({
            count,
        });
    };

    overview = async (req: Request, res: Response) => {
        const results = await Promise.all([
            this.testRequestService.countTestRequestsToday(),
            this.sampleService.countSamplesNotCollected(),
            this.sampleService.countSamplesNotAnalyzed(),
            this.sampleService.countSamplesWaitingForResult(),
        ]);

        const [
            todayTestRequestCount,
            notCollectedSampleCount,
            notAnalyzedSampleCount,
            waitingForResultSampleCount,
        ] = results;

        res.status(200).json({
            todayTestRequestCount,
            notCollectedSampleCount,
            notAnalyzedSampleCount,
            waitingForResultSampleCount,
        });
    };

    getTestRequestStats = async (req: Request, res: Response) => {
        const { type, groupBy, startDate, endDate } = TestRequestStatsQuerySchema.parse(req.query);

        const stats = await this.testRequestService.getTestRequestStats(
            type,
            groupBy,
            startDate,
            endDate
        );

        res.status(200).json({
            data: stats,
        });
    };

    getTestServicesRatio = async (req: Request, res: Response) => {
        const { startDate, endDate } = TestServicesRatioQuerySchema.parse(req.query);

        const stats = await this.testRequestService.getTestServicesRatio(
            startDate,
            endDate
        );

        res.status(200).json({
            data: stats,
        });
    };

    updateTestRequest = async (req: Request, res: Response) => {
        const { id } = idSchema.parse(req.params);
        const validatedData = UpdateTestRequestSchema.parse(req.body);
        
        const userId = req.userData.userId;
        const userName = req.userData.username;
        
        await this.testRequestService.updateTestRequest(
            id,
            userId,
            userName,
            validatedData
        );
        
        res.status(200).json({
            success: true,
            message: "Chỉ định xét nghiệm đã được cập nhật thành công"
        });
    };

    cancelTestList = async (req: Request, res: Response) => {
        const { test_request_id, test_list_id } = CancelTestListSchema.parse(req.body);
        
        const userId = req.userData.userId;
        const userName = req.userData.username;
        
        await this.testRequestService.cancelTestList(
            test_request_id,
            test_list_id,
            userId,
            userName
        );
        
        res.status(200).json({
            success: true,
            message: "Danh sách xét nghiệm đã được hủy thành công"
        });
    };
}
