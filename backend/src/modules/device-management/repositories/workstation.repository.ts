import { FilterQuery, Query, Document, Types } from "mongoose";
import { IWorkstation } from "../interfaces/workstation.interface";
import { WorkstationModel } from "../models/workstation.model";
import { BaseRepository } from "../../../repositories/base.repository";

export class WorkstationRepository extends BaseRepository<IWorkstation> {
    constructor() {
        super(WorkstationModel);
    }

    findAll(
        filter?: FilterQuery<IWorkstation>,
        sort?: Record<string, 1 | -1>,
        page?: number,
        limit?: number
    ) {
        const query = super.findAll(filter, sort, page, limit);

        return query
            .populate({
                path: "key",
                select: "key_value status exp end_at used_at",
            })
            .populate("devices");
    }

    findWorkstationByName(name: string) {
        return WorkstationModel.findOne({ name });
    }

    findWorkstationByLink(workstation_link: string) {
        return WorkstationModel.findOne({ workstation_link });
    }
}
