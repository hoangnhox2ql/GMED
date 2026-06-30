import mongoose, { Types } from "mongoose";
import { z } from "zod";

import BadGatewayError from "../../../errors/bad-gateway.error";
import ConflictError from "../../../errors/conflict.error";
import NotFoundError from "../../../errors/not-found.error";

import { buildSearchFilter, buildSortQuery } from "../../../utils/util";

import { KeyStatus } from "../enums/key.enum";
import { WorkstationStatus } from "../enums/workstation.enum";

import { KeyRepository } from "../repositories/key.repository";
import { WorkstationRepository } from "../repositories/workstation.repository";
import { AxiosHttpClient, HttpClient } from "../../../shared/http/http-client";
import { DeviceModel } from "../models/device.model";
import { buildKeyPersistenceFields } from "../utils/key-secret.util";

import {
    CreateWorkstationWithKeySchema,
    FindWorkstationQuerySchema,
    UpdateWorkstationSchema,
} from "../validations/workstation.validation";

const WORKSTATION_SORT_FIELDS = [
    "name",
    "workstation_link",
    "status",
    "created_at",
    "updated_at",
] as const;

export class WorkstationService {
    constructor(
        private readonly workstationRepository = new WorkstationRepository(),
        private readonly keyRepository = new KeyRepository(),
        private readonly httpClient: HttpClient = new AxiosHttpClient()
    ) {}

    private async validateWorkstationExistence(name: string, link: string) {
        const existingName =
            await this.workstationRepository.findWorkstationByName(name);
        if (existingName) {
            throw new ConflictError("Tên workstation đã tồn tại");
        }

        const existingPath =
            await this.workstationRepository.findWorkstationByLink(link);
        if (existingPath) {
            throw new ConflictError(
                `Workstation link đã tồn tại với workstation ${existingPath.name}`
            );
        }
    }

    createWorkstation = async (
        userId: string,
        data: z.infer<typeof CreateWorkstationWithKeySchema>
    ) => {
        const { key, ...workstationData } = data;

        const existKey = await this.keyRepository.findKeyByKeyValue(key);

        if (!existKey) {
            throw new NotFoundError("Key không tồn tại");
        }

        if (existKey.status === KeyStatus.USED) {
            throw new ConflictError("Key đã được sử dụng");
        }

        await this.validateWorkstationExistence(
            workstationData.name,
            workstationData.workstation_link
        );

        const session = await mongoose.startSession();
        session.startTransaction();

        try {
            const [workstation] =
                await this.workstationRepository.createWithTransaction(
                    {
                        ...workstationData,
                        key: existKey._id,
                        created_by: new Types.ObjectId(userId),
                    },
                    session
                );

            const updatedKey = await this.keyRepository.updateWithFilter(
                {
                    _id: existKey._id,
                    status: KeyStatus.UNUSED,
                    $or: [
                        { assigned_workstation: { $exists: false } },
                        { assigned_workstation: null },
                    ],
                },
                {
                    $set: {
                        ...buildKeyPersistenceFields(key),
                        status: KeyStatus.USED,
                        used_at: new Date(),
                        end_at: new Date(
                            Date.now() + existKey.exp * 24 * 60 * 60 * 1000
                        ),
                        assigned_workstation: workstation._id,
                    },
                },
                session
            );

            if (!updatedKey) {
                throw new ConflictError("Key đã được sử dụng");
            }

            await session.commitTransaction();
            return workstation;
        } catch (error) {
            await session.abortTransaction();
            throw error;
        } finally {
            await session.endSession();
        }
    };

    listAllWorkstations = async (
        query: z.infer<typeof FindWorkstationQuerySchema>
    ) => {
        const { search, sort, page, limit, status } = query;
        const filter = buildSearchFilter(search, ["name"], { status });

        const sortOptions = buildSortQuery(sort, WORKSTATION_SORT_FIELDS);

        const total = await this.workstationRepository.count(filter);

        const workstations = await this.workstationRepository.findAll(
            filter,
            sortOptions,
            page,
            limit
        );

        return { total, workstations };
    };

    getWorkstationById = async (id: string) => {
        const workstation = await this.workstationRepository.findById(id);
        if (!workstation) {
            throw new NotFoundError("Workstation không tồn tại");
        }
        return workstation;
    };

    updateWorkstation = async (
        userId: string,
        id: string,
        workstationData: z.infer<typeof UpdateWorkstationSchema>
    ) => {
        // Check duplicate name if provided
        if (workstationData.name) {
            const existingByName =
                await this.workstationRepository.findWorkstationByName(
                    workstationData.name
                );
            if (existingByName && String(existingByName._id) !== id) {
                throw new ConflictError("Tên workstation đã tồn tại");
            }
        }

        // Check duplicate link if provided
        if (workstationData.workstation_link) {
            const existingByLink =
                await this.workstationRepository.findWorkstationByLink(
                    workstationData.workstation_link
                );
            if (existingByLink && String(existingByLink._id) !== id) {
                throw new ConflictError("Workstation link đã tồn tại");
            }
        }

        return await this.workstationRepository.updateById(id, {
            ...workstationData,
            updated_by: new Types.ObjectId(userId),
        });
    };

    deleteWorkstation = async (id: string) => {
        const workstation = await this.workstationRepository.findById(id);
        if (!workstation) {
            throw new NotFoundError("Workstation không tồn tại");
        }

        const hasDevicesInWorkstation =
            Array.isArray(workstation.devices) && workstation.devices.length > 0;
        const hasDevicesByReference = await DeviceModel.exists({
            workstation: new Types.ObjectId(id),
        });
        if (hasDevicesInWorkstation || hasDevicesByReference) {
            throw new ConflictError("Không thể xóa workstation đang có thiết bị");
        }

        const session = await mongoose.startSession();
        session.startTransaction();

        try {
            const result = await this.workstationRepository.deleteById(
                id,
                session
            );
            if (result.deletedCount === 0) {
                throw new NotFoundError("Workstation không tồn tại");
            }
            await this.keyRepository.updateWithFilter(
                { _id: workstation.key },
                {
                    $set: { status: KeyStatus.UNUSED },
                    $unset: {
                        used_at: "",
                        end_at: "",
                        assigned_workstation: "",
                    },
                },
                session
            );

            await session.commitTransaction();
            return result;
        } catch (error) {
            await session.abortTransaction();
            if (error instanceof NotFoundError) {
                throw error;
            }
            if (error instanceof ConflictError) {
                throw error;
            }
            throw new BadGatewayError("Có lỗi xảy ra khi xóa workstation");
        } finally {
            await session.endSession();
        }
    };

    activateWorkstation = async (id: string) => {
        const workstation = await this.getWorkstationById(id);

        const url = `${workstation.workstation_link}/api/configsys/status`;

        try {
            const response = await this.httpClient.get(url, { timeout: 5000 });

            if (response.status === 200) {
                const updatedWorkstation =
                    await this.workstationRepository.updateById(id, {
                        status: WorkstationStatus.ACTIVE,
                    });
                return updatedWorkstation;
            }

            // Non-200 response: mark INACTIVE and throw
            await this.workstationRepository.updateById(id, {
                status: WorkstationStatus.INACTIVE,
            });
            throw new BadGatewayError("Workstation no response! Please check the workstation's status and try again.");
        } catch (error) {
            // On connection/probe errors, mark INACTIVE and rethrow typed error
            await this.workstationRepository.updateById(id, {
                status: WorkstationStatus.INACTIVE,
            });
            if (error instanceof NotFoundError) {
                throw error;
            }
            throw new BadGatewayError("Unable to connect workstation! Please check the workstation's status and try again.");
        }
    };

    deactivateWorkstation = async (id: string) => {
        // Ensure workstation exists
        await this.getWorkstationById(id);

        const updated = await this.workstationRepository.updateById(id, {
            status: WorkstationStatus.INACTIVE,
        });

        return updated;
    };
}
