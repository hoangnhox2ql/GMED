import { Request, Response } from "express";
import { AccessHistoryService } from "../services/access-history.service";
import { FindQuerySchema } from "../../../validation/find-query.validation";

export class AccessHistoryController {
    private readonly accessHistoryService: AccessHistoryService;

    constructor() {
        this.accessHistoryService = new AccessHistoryService();
    }

    listAllAccessHistory = async (req: Request, res: Response) => {
        const validatedQuery = FindQuerySchema.parse(req.query);

        const { total, history, page, limit } =
            await this.accessHistoryService.listAllAccessHistory(
                validatedQuery
            );

        res.status(200).json({
            page,
            limit,
            total,
            pages: limit ? Math.ceil(total / limit) : undefined,
            data: history,
            success: true,
        });
    };
}
