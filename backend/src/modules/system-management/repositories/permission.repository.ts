import { ClientSession, FilterQuery, QueryOptions, UpdateQuery } from "mongoose";
import { BaseRepository } from "../../../repositories/base.repository";
import { IPermission } from "../interfaces/permission.interface";
import { PermissionModel } from "../models/permission.model";

export class PermissionRepository extends BaseRepository<IPermission> {
    constructor() {
        super(PermissionModel);
    }

    findPermissionByName(name: string) {
        return PermissionModel.findOne({ name });
    }

    findActivePermissionsByIds(ids: string[]) {
        return PermissionModel.find({
            _id: { $in: ids },
            status: true,
        });
    }

    countActiveByNames(names: string[], session?: ClientSession) {
        const query = PermissionModel.countDocuments({
            name: { $in: names },
            status: true,
        });
        if (session) {
            query.session(session);
        }
        return query;
    }

    exportCursor() {
        return PermissionModel.find({})
            .populate({
                path: "created_by",
                select: "username",
            })
            .populate({
                path: "updated_by",
                select: "username",
            })
            .lean()
            .cursor();
    }
}
