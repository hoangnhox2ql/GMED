import { ClientSession, FilterQuery, QueryOptions, Types, UpdateQuery } from "mongoose";
import { BaseRepository } from "../../../repositories/base.repository";
import { IRole } from "../interfaces/role.interface";
import { RoleModel } from "../models/role.model";

export class RoleRepository extends BaseRepository<IRole> {
    constructor() {
        super(RoleModel);
    }

    findRoleByName(name: string) {
        return RoleModel.findOne({ name });
    }

    findActiveRolesByIdsWithPermissions(ids: string[]) {
        return RoleModel.find({
            _id: { $in: ids.map((id) => new Types.ObjectId(id)) },
            status: true,
        }).populate({
            path: "permissions",
            match: { status: true },
            select: "id name status",
        });
    }

    findAllWithPermissions() {
        return RoleModel.find({})
            .populate({
                path: "permissions",
                select: "name",
            })
            .populate({
                path: "created_by",
                select: "username",
            })
            .populate({
                path: "updated_by",
                select: "username",
            })
            .lean();
    }

    countActiveGrantAllExcept(id?: string, session?: ClientSession) {
        const query = RoleModel.countDocuments({
            status: true,
            grant_all: true,
            ...(id ? { _id: { $ne: id } } : {}),
        });
        if (session) {
            query.session(session);
        }
        return query;
    }

    exportCursorWithPermissions() {
        return RoleModel.find({})
            .populate({
                path: "permissions",
                select: "name",
            })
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
