import { Request, Response } from "express";
import { ConsoleService } from "../services/console.service";
import {
    CreateWorkstationSchema,
    GetDeviceTestIndexSchema,
} from "../../console/validations/console.validation";
import { CreateTestResultFromConsoleSchema } from "../../console/validations/console.validation";

export class ConsoleController {
    private readonly consoleService: ConsoleService;

    constructor() {
        this.consoleService = new ConsoleService();
    }

    createWorkstationFromConsole = async (req: Request, res: Response) => {
        const keyData = req.keyData;
        const workstationData = CreateWorkstationSchema.parse(req.body);

        const workstation =
            await this.consoleService.createWorkstationFromConsole(
                keyData,
                workstationData
            );

        res.status(201).json({
            message: "Cập nhật thành công workstation",
            success: true,
            data: workstation,
        });
    };

    createTestResultFromConsole = async (req: Request, res: Response) => {
        const data = CreateTestResultFromConsoleSchema.parse(req.body);
        const result = await this.consoleService.createTestResultFromConsole(
            req.keyData,
            data
        );
        res.status(201).json({
            message: "Test result created successfully",
            data: result,
            success: true,
        });
    };

    getDeviceTestIndexFromConsole = async (req: Request, res: Response) => {
        const data = GetDeviceTestIndexSchema.parse(req.body);
        const result = await this.consoleService.getDeviceTestIndexFromConsole(
            req.keyData,
            data
        );
        res.status(200).json({
            data: result,
        });
    };
}
