import { Request, Response } from "express";
import { SampleService } from "../services/sample.service";
import {
    AnalyzeSampleSchema,
    CancelSampleSchema,
    DeviceUsageStatsQuerySchema,
    RecordSampleSchema,
    UpdateAppointmentSchema,
} from "../validations/sample.validation";
import { FindSamplesByStatusQuerySchema } from "../../test-request-management/validations/test-request.validation";
import { idSchema } from "../../../validation/objectid.validation";

export class SampleController {
    private readonly sampleService: SampleService;

    constructor() {
        this.sampleService = new SampleService();
    }

    recordSample = async (req: Request, res: Response) => {
        const userId = req.userData.userId;
        const username = req.userData.username;
        const data = RecordSampleSchema.parse(req.body);

        await this.sampleService.recordSample(userId, username, data);

        res.status(200).json({ message: "Ghi nhận mẫu thành công" });
    };

    getSamplesByStatus = async (req: Request, res: Response) => {
        const query = FindSamplesByStatusQuerySchema.parse(req.query);

        const { total, data } = await this.sampleService.getSamplesByStatus(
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

    analyzeSample = async (req: Request, res: Response) => {
        const { id } = idSchema.parse(req.params);
        const data = AnalyzeSampleSchema.parse(req.body);
        const { userId, username } = req.userData;

        await this.sampleService.analyzeSample(userId, username, id, data);

        res.status(200).json({ message: "Phân tích mẫu thành công" });
    };

    countSamplesNotCollected = async (req: Request, res: Response) => {
        const count = await this.sampleService.countSamplesNotCollected();
        res.status(200).json({ count });
    };

    countSamplesNotAnalyzed = async (req: Request, res: Response) => {
        const count = await this.sampleService.countSamplesNotAnalyzed();
        res.status(200).json({ count });
    };

    countSamplesWaitingForResult = async (req: Request, res: Response) => {
        const count = await this.sampleService.countSamplesWaitingForResult();
        res.status(200).json({ count });
    };

    getDeviceUsageStats = async (req: Request, res: Response) => {
        const { startDate, endDate } = DeviceUsageStatsQuerySchema.parse(
            req.query
        );

        const stats = await this.sampleService.getDeviceUsageStats(
            startDate,
            endDate
        );

        res.status(200).json({
            success: true,
            data: stats,
        });
    };

    updateSampleAppointment = async (req: Request, res: Response) => {
        const data = UpdateAppointmentSchema.parse(req.body);
        const { userId, username } = req.userData;

        await this.sampleService.updateSampleAppointment(
            userId,
            username,
            data
        );

        res.status(200).json({ message: "Cập nhật ngày hẹn thành công" });
    };

    cancelSample = async (req: Request, res: Response) => {
        const data = CancelSampleSchema.parse(req.body);
        const { userId, username } = req.userData;

        await this.sampleService.cancelSample(userId, username, data);

        res.status(200).json({ message: "Hủy mẫu xét nghiệm thành công" });
    };
}
