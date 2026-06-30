import { ClientSession, FilterQuery, Types } from "mongoose";
import { BaseRepository } from "../../../repositories/base.repository";
import { IUser } from "../interfaces/user.interface";
import { UserModel } from "../models/user.model";

export class UserRepository extends BaseRepository<IUser> {
    constructor() {
        super(UserModel);
    }

    override findAll(
        filter?: FilterQuery<IUser>,
        sort?: Record<string, 1 | -1>,
        page?: number,
        limit?: number,
        isLean: boolean = true,
    ) {
        return super.findAll(filter, sort, page, limit, isLean).populate({
            path: "roles",
            select: "id name grant_all permissions",
            populate: {
                path: "permissions",
                select: "id name",
            },
        });
    }

    findUserWithPasswordById(id: string) {
        return UserModel.findById(id).select("+password");
    }

    private findExtendedUser(
        filter: FilterQuery<IUser>,
        includePassword: boolean,
        activeOnly: boolean,
    ) {
        const match = activeOnly ? { status: true } : {};
        const options = includePassword ? { select: "+password" } : {};
        return UserModel.findOne(filter, {}, options)
            .populate<{
                roles: {
                    _id: Types.ObjectId;
                    name: string;
                    status: boolean;
                    grant_all: boolean;
                    permissions: {
                        _id: Types.ObjectId;
                        name: string;
                        status: boolean;
                    }[];
                }[];
            }>({
                path: "roles",
                match,
                select: "id name status grant_all permissions",
                populate: {
                    path: "permissions",
                    match,
                    select: "id name status",
                },
            })
            .lean();
    }

    findExtendedUserById(
        id: string,
        includePassword: boolean = false,
        activeOnly: boolean = false,
    ) {
        return this.findExtendedUser({ _id: id }, includePassword, activeOnly);
    }

    findExtendedUserByUsername(
        username: string,
        includePassword: boolean = false,
        activeOnly: boolean = false,
    ) {
        return this.findExtendedUser({ username }, includePassword, activeOnly);
    }

    findUserByUsername(username: string) {
        return UserModel.findOne({ username });
    }

    findUserByUserCode(userCode: string, excludeId?: string) {
        return UserModel.findOne({
            "detail_user.user_code": userCode,
            ...(excludeId ? { _id: { $ne: excludeId } } : {}),
        });
    }

    findUsersByIdsWithRoles(ids: string[]) {
        return UserModel.find({ _id: { $in: ids } })
            .populate<{
                roles: {
                    _id: Types.ObjectId;
                    name: string;
                    status: boolean;
                    grant_all: boolean;
                }[];
            }>({
                path: "roles",
                select: "id name status grant_all",
            })
            .lean();
    }

    async countActiveUsersWithActiveGrantAllRole(options: {
        excludeUserIds?: string[];
        excludeRoleIds?: string[];
    } = {}, session?: ClientSession) {
        const excludeUserObjectIds = (options.excludeUserIds ?? []).map(
            (id) => new Types.ObjectId(id)
        );
        const excludeRoleObjectIds = (options.excludeRoleIds ?? []).map(
            (id) => new Types.ObjectId(id)
        );

        const aggregation = UserModel.aggregate<{ count: number }>([
            {
                $match: {
                    status: true,
                    ...(excludeUserObjectIds.length > 0
                        ? { _id: { $nin: excludeUserObjectIds } }
                        : {}),
                },
            },
            {
                $lookup: {
                    from: "roles",
                    localField: "roles",
                    foreignField: "_id",
                    as: "role_docs",
                },
            },
            {
                $match: {
                    role_docs: {
                        $elemMatch: {
                            status: true,
                            grant_all: true,
                            ...(excludeRoleObjectIds.length > 0
                                ? { _id: { $nin: excludeRoleObjectIds } }
                                : {}),
                        },
                    },
                },
            },
            { $count: "count" },
        ]);

        if (session) {
            aggregation.session(session);
        }

        const result = await aggregation;

        return result[0]?.count ?? 0;
    }

    findUserForRefresh(id: string) {
        return UserModel.findById(id)
            .select("+refresh_token")
            .populate<{
                roles: {
                    _id: Types.ObjectId;
                    name: string;
                    status: boolean;
                    grant_all: boolean;
                }[];
            }>({
                path: "roles",
                select: "id name status grant_all",
            })
            .lean();
    }

    rotateRefreshTokenHash(id: string, expectedHash: string, newHash: string) {
        return UserModel.findOneAndUpdate(
            { _id: id, refresh_token: expectedHash },
            { $set: { refresh_token: newHash } },
            { new: true, timestamps: false },
        );
    }

    updateUserRefreshToken(id: string, refreshToken: string | null) {
        return UserModel.findByIdAndUpdate(
            id,
            { refresh_token: refreshToken },
            { timestamps: false },
        );
    }

    revokeUserSessions(id: string) {
        return UserModel.findByIdAndUpdate(
            id,
            {
                $set: { refresh_token: null },
                $inc: { token_version: 1 },
            },
            { timestamps: false, new: true },
        );
    }

    revokeManyUserSessions(ids: string[]) {
        return UserModel.updateMany(
            { _id: { $in: ids } },
            {
                $set: { refresh_token: null },
                $inc: { token_version: 1 },
            },
            { timestamps: false },
        );
    }

    findAllWithPasswords(
        filter?: FilterQuery<IUser>,
        sort?: Record<string, 1 | -1>,
        page?: number,
        limit?: number,
    ) {
        const query = UserModel.find(filter || {}).select("+password");

        // Xử lý sắp xếp
        if (sort) {
            query.sort(sort);
        }

        // Xử lý phân trang
        if (page && limit) {
            const startIndex = (page - 1) * limit;
            query.skip(startIndex).limit(limit);
        }

        return query
            .populate({
                path: "roles",
                select: "id name grant_all permissions",
                populate: {
                    path: "permissions",
                    select: "id name",
                },
            })
            .populate({
                path: "created_by",
                select: "id username",
                strictPopulate: false,
            })
            .populate({
                path: "updated_by",
                select: "id username",
                strictPopulate: false,
            })
            .lean(); // Convert to plain JS object
    }

    exportCursor() {
        return UserModel.find({})
            .populate({
                path: "roles",
                select: "id name grant_all permissions",
                populate: {
                    path: "permissions",
                    select: "id name",
                },
            })
            .populate({
                path: "created_by",
                select: "id username",
                strictPopulate: false,
            })
            .populate({
                path: "updated_by",
                select: "id username",
                strictPopulate: false,
            })
            .lean()
            .cursor();
    }
}
