import { Request, Response } from "express";

import { WorkstationService } from "../services/workstation.service";

import NotFoundError from "../../../errors/not-found.error";

import {
    CreateWorkstationWithKeySchema,
    FindWorkstationQuerySchema,
    UpdateWorkstationSchema,
} from "../validations/workstation.validation";
import { idSchema } from "../../../validation/objectid.validation";

export class WorkstationController {
    private readonly workstationService: WorkstationService;

    constructor() {
        this.workstationService = new WorkstationService();
    }

    createWorkstation = async (req: Request, res: Response) => {
        const userId = req.userData.userId;
        const workstationData = CreateWorkstationWithKeySchema.parse(req.body);

        const workstation = await this.workstationService.createWorkstation(
            userId,
            workstationData
        );

        res.status(201).json({
            message: "Tạo thành công workstation",
            success: true,
            data: workstation,
        });
    };

    listAllWorkstations = async (req: Request, res: Response) => {
        const validatedQuery = FindWorkstationQuerySchema.parse(req.query);

        const { total, workstations } =
            await this.workstationService.listAllWorkstations(validatedQuery);

        const { page, limit } = validatedQuery;

        res.status(200).json({
            page,
            limit,
            total,
            pages: limit ? Math.ceil(total / limit) : undefined,
            data: workstations,
            success: true,
        });
    };

    getWorkstationById = async (req: Request, res: Response) => {
        const { id } = idSchema.parse(req.params);
        const workstation = await this.workstationService.getWorkstationById(
            id
        );

        res.status(200).json({
            data: workstation,
            success: true,
        });
    };

    updateWorkstation = async (req: Request, res: Response) => {
        const userId = req.userData.userId;
        const { id } = idSchema.parse(req.params);
        const workstationData = UpdateWorkstationSchema.parse(req.body);

        const workstation = await this.workstationService.updateWorkstation(
            userId,
            id,
            workstationData
        );

        if (!workstation) {
            throw new NotFoundError("Workstation không tồn tại");
        }

        res.status(200).json({
            message: "Câp nhật thành công workstation",
            success: true,
            data: workstation,
        });
    };

    deleteWorkstation = async (req: Request, res: Response) => {
        const { id } = idSchema.parse(req.params);

        await this.workstationService.deleteWorkstation(id);

        res.status(200).json({
            message: "Workstation đã được xóa",
            success: true,
        });
    };

    activateWorkstation = async (req: Request, res: Response) => {
        const { id } = idSchema.parse(req.params);

        const updatedWorkstation =
            await this.workstationService.activateWorkstation(id);

        res.status(200).json({
            success: true,
            message: "Kích hoạt máy trạm thành công",
            data: updatedWorkstation,
        });
    };

    deactivateWorkstation = async (req: Request, res: Response) => {
        const { id } = idSchema.parse(req.params);

        const updatedWorkstation =
            await this.workstationService.deactivateWorkstation(id);

        res.status(200).json({
            success: true,
            message: "Vô hiệu hóa máy trạm thành công",
            data: updatedWorkstation,
        });
    };
}
