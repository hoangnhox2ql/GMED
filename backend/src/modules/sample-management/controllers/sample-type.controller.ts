import { Request, Response } from "express";

import { SampleTypeService } from "../services/sample-type.service";

import { idSchema } from "../../../validation/objectid.validation";
import {
    CreateSampleTypeSchema,
    FindSampleTypeQuerySchema,
    UpdateSampleTypeSchema,
} from "../validations/sample-type.validation";

export class SampleTypeController {
    private readonly sampleTypeService: SampleTypeService;

    constructor() {
        this.sampleTypeService = new SampleTypeService();
    }

    listAllSampleTypes = async (req: Request, res: Response) => {
        const validatedQuery = FindSampleTypeQuerySchema.parse(req.query);

        const { total, sampleTypes } =
            await this.sampleTypeService.listAllSampleTypes(validatedQuery);

        const { page, limit } = validatedQuery;

        res.status(200).json({
            page,
            limit,
            total,
            pages: limit ? Math.ceil(total / limit) : undefined,
            data: sampleTypes,
            success: true,
        });
    };

    getSampleTypeById = async (req: Request, res: Response) => {
        const { id } = idSchema.parse(req.params);

        const sampleType = await this.sampleTypeService.getSampleTypeById(id);

        res.status(200).json({
            data: sampleType,
            success: true,
        });
    };

    createSampleType = async (req: Request, res: Response) => {
        const userId = req.userData.userId;
        const data = CreateSampleTypeSchema.parse(req.body);

        await this.sampleTypeService.createSampleType(userId, data);

        res.status(201).json({
            message: "Mẫu xét nghiệm đã được tạo",
        });
    };

    updateSampleTypeById = async (req: Request, res: Response) => {
        const userId = req.userData.userId;
        const { id } = idSchema.parse(req.params);
        const data = UpdateSampleTypeSchema.parse(req.body);

        await this.sampleTypeService.updateSampleTypeById(userId, id, data);

        res.status(200).json({
            message: "Mẫu xét nghiệm đã được cập nhật",
        });
    };

    deleteSampleTypeById = async (req: Request, res: Response) => {
        const { id } = idSchema.parse(req.params);

        await this.sampleTypeService.deleteSampleTypeById(id);

        res.status(200).json({
            message: "Mẫu xét nghiệm đã được xóa",
        });
    };
}
