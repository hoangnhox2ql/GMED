import mongoose, { Types } from "mongoose";
import { z } from "zod";

import ConflictError from "../../../errors/conflict.error";
import NotFoundError from "../../../errors/not-found.error";
import { TestRequestTestListStatus } from "../../../enums/test-request-test-list.enum";
import { buildSortQuery } from "../../../utils/util";
import { TestListRepository } from "../../category-management/repositories/test-list.repository";
import { DeviceStatus } from "../../device-management/enums/device.enum";
import { DeviceRepository } from "../../device-management/repositories/device.repository";
import { TestRequestRepository } from "../../test-request-management/repositories/test-request.repository";
import { FindSamplesByStatusQuerySchema } from "../../test-request-management/validations/test-request.validation";
import { SampleRepository } from "../repositories/sample.repository";
import {
    AnalyzeSampleSchema,
    CancelSampleSchema,
    RecordSampleSchema,
    UpdateAppointmentSchema,
} from "../validations/sample.validation";

const SAMPLE_SORT_FIELDS = [
    "priority",
    "created_at",
    "sample_code",
    "sample_date",
    "sample_type_name",
    "test_request_code",
    "near_appointment",
    "far_appointment",
] as const;

type SampleTestListMatch = {
    index: number;
    testListId: string;
    status?: number;
};

export class SampleService {
    private readonly sampleRepository: SampleRepository;
    private readonly testRequestRepository: TestRequestRepository;
    private readonly deviceRepository: DeviceRepository;
    private readonly testListRepository: TestListRepository;

    constructor() {
        this.sampleRepository = new SampleRepository();
        this.testRequestRepository = new TestRequestRepository();
        this.deviceRepository = new DeviceRepository();
        this.testListRepository = new TestListRepository();
    }

    private findCurrentSampleMatches = (
        testRequest: any,
        sampleId: string
    ): SampleTestListMatch[] => {
        const matches: SampleTestListMatch[] = [];

        for (let i = 0; i < testRequest.test_lists.length; i++) {
            const testList = testRequest.test_lists[i];
            const lastExecution = testList.test_execution?.at(-1);

            if (lastExecution?.sample?.toString() === sampleId) {
                matches.push({
                    index: i,
                    testListId: testList.test_list.toString(),
                    status: testList.status,
                });
            }
        }

        return matches;
    };

    private ensureValidRecordState = (matches: SampleTestListMatch[]) => {
        const invalidMatch = matches.find(
            (match) =>
                match.status !== TestRequestTestListStatus.WAITINGFORSAMPLING
        );

        if (invalidMatch) {
            throw new ConflictError("Trang thai mau khong cho phep ghi nhan");
        }
    };

    private ensureValidAnalyzeState = (matches: SampleTestListMatch[]) => {
        const invalidMatch = matches.find(
            (match) => match.status !== TestRequestTestListStatus.SAMPLED
        );

        if (invalidMatch) {
            throw new ConflictError("Chi duoc phan tich mau da duoc ghi nhan");
        }
    };

    private ensureValidCancelState = (matches: SampleTestListMatch[]) => {
        const invalidMatch = matches.find(
            (match) =>
                (match.status ?? 0) >= TestRequestTestListStatus.COMPLETED
        );

        if (invalidMatch) {
            throw new ConflictError("Trang thai mau khong cho phep huy");
        }
    };

    recordSample = async (
        userId: string,
        username: string,
        data: z.infer<typeof RecordSampleSchema>
    ) => {
        const { sample_id: sampleId, test_request_id: testRequestId } = data;
        const [sample, testRequest] = await Promise.all([
            this.sampleRepository.findById(sampleId),
            this.testRequestRepository.findById(testRequestId),
        ]);

        if (!sample) {
            throw new NotFoundError("Khong tim thay mau xet nghiem");
        }

        if (!testRequest) {
            throw new NotFoundError("Khong tim thay yeu cau xet nghiem");
        }

        if (sample.sample_date) {
            throw new ConflictError("Mau da duoc ghi nhan");
        }

        const matches = this.findCurrentSampleMatches(testRequest, sampleId);
        if (matches.length === 0) {
            throw new NotFoundError(
                "Khong tim thay mau xet nghiem trong chi dinh"
            );
        }
        this.ensureValidRecordState(matches);

        const currentTime = new Date();
        const session = await mongoose.startSession();
        session.startTransaction();

        try {
            const updatedSample = await this.sampleRepository.update(
                {
                    _id: new Types.ObjectId(sampleId),
                    sample_date: null,
                } as any,
                {
                    $set: {
                        sample_date: currentTime,
                        updated_by: new Types.ObjectId(userId),
                    },
                },
                session
            );

            if (!updatedSample) {
                throw new ConflictError("Mau da duoc ghi nhan");
            }

            const testLists = await this.testListRepository.findByIds(
                matches.map((match) => match.testListId)
            );

            if (testLists.length !== matches.length) {
                throw new NotFoundError("Khong tim thay dich vu xet nghiem");
            }

            let maxFarDays = 0;
            let maxNearHours = 0;

            for (const testList of testLists) {
                if (
                    testList.far_appointment_days &&
                    testList.far_appointment_days > maxFarDays
                ) {
                    maxFarDays = testList.far_appointment_days;
                }

                if (
                    testList.near_appointment_hours &&
                    testList.near_appointment_hours > maxNearHours
                ) {
                    maxNearHours = testList.near_appointment_hours;
                }
            }

            const setUpdates: Record<string, any> = {};

            let nearAppointment: Date | undefined;
            let farAppointment: Date | undefined;

            if (maxNearHours > 0) {
                nearAppointment = new Date(currentTime);
                nearAppointment.setHours(
                    nearAppointment.getHours() + maxNearHours
                );
            }

            if (maxFarDays > 0) {
                farAppointment = new Date(currentTime);
                farAppointment.setDate(
                    farAppointment.getDate() + maxFarDays
                );
            }

            if (nearAppointment) {
                setUpdates.near_appointment = nearAppointment;
            }
            if (farAppointment) {
                setUpdates.far_appointment = farAppointment;
            }

            const statusUpdate =
                await this.testRequestRepository.updateTestListsConditionally(
                    testRequest._id.toString(),
                    matches.map((match) => ({
                        testListId: match.testListId,
                        sampleCode: sample.sample_code,
                        fromStatuses: [
                            TestRequestTestListStatus.WAITINGFORSAMPLING,
                        ],
                        status: TestRequestTestListStatus.SAMPLED,
                        log: `${
                            TestRequestTestListStatus.SAMPLED
                        } - ${currentTime.toISOString()} - ${username}`,
                        set: setUpdates,
                    })),
                    session
                );

            if (statusUpdate.matchedCount !== matches.length) {
                throw new ConflictError("Trạng thái mẫu đã thay đổi, không thể ghi nhận");
            }

            await this.testRequestRepository.updateById(
                testRequest._id.toString(),
                { $set: { updated_by: new Types.ObjectId(userId) } },
                session
            );

            await session.commitTransaction();
        } catch (error) {
            await session.abortTransaction();
            throw error;
        } finally {
            session.endSession();
        }
    };

    getSamplesByStatus = async (
        query: z.infer<typeof FindSamplesByStatusQuerySchema>
    ) => {
        const {
            page,
            limit,
            search,
            sort,
            canceled,
            priority,
            sample_type,
            start_date,
            end_date,
            patient_code,
            sample_code,
        } = query;

        const sortOptions = buildSortQuery(sort, SAMPLE_SORT_FIELDS);

        const data = await this.testRequestRepository.findSamplesByStatus(
            {
                search,
                priorities: priority,
                sampleTypes: sample_type,
                canceled,
                startDate: start_date,
                endDate: end_date,
                patient_code,
                sample_code,
            },
            sortOptions,
            page,
            limit
        );

        const total =
            data[0].metadata.length > 0 ? data[0].metadata[0].total : 0;

        return { total, data: data[0].data };
    };

    analyzeSample = async (
        userId: string,
        username: string,
        sampleId: string,
        data: z.infer<typeof AnalyzeSampleSchema>
    ) => {
        const sample = await this.sampleRepository.findById(sampleId);

        if (!sample) {
            throw new NotFoundError("Khong tim thay mau xet nghiem");
        }

        if (!sample.sample_date) {
            throw new ConflictError("Mau chua duoc ghi nhan");
        }

        const [devices, testRequest] = await Promise.all([
            this.deviceRepository.findByIds(data.devices),
            this.testRequestRepository.findTestRequestBySampleCode(
                sample.sample_code
            ),
        ]);

        if (devices.length !== data.devices.length) {
            throw new NotFoundError("Khong tim thay mot so thiet bi xet nghiem");
        }

        if (!testRequest) {
            throw new NotFoundError("Khong tim thay yeu cau xet nghiem");
        }

        const matches = this.findCurrentSampleMatches(testRequest, sampleId);
        if (matches.length === 0) {
            throw new NotFoundError(
                "Khong tim thay mau xet nghiem trong chi dinh"
            );
        }
        this.ensureValidAnalyzeState(matches);

        const sampleTypeId = sample.sample_type?.toString();
        if (!sampleTypeId) {
            throw new ConflictError("Mau khong co loai mau xet nghiem");
        }

        for (const device of devices) {
            if (device.status !== DeviceStatus.ACTIVE) {
                throw new ConflictError("Thiet bi chua san sang phan tich");
            }

            if (device.sample_type?.toString() !== sampleTypeId) {
                throw new ConflictError(
                    "Thiet bi khong phu hop voi loai mau xet nghiem"
                );
            }
        }

        const session = await mongoose.startSession();
        session.startTransaction();

        try {
            await this.sampleRepository.updateById(
                sampleId,
                {
                    $addToSet: {
                        devices: {
                            $each: data.devices.map(
                                (id) => new Types.ObjectId(id)
                            ),
                        },
                    },
                    $set: {
                        updated_by: new Types.ObjectId(userId),
                    },
                },
                session
            );

            const currentTime = new Date();
            const statusUpdate =
                await this.testRequestRepository.updateTestListsConditionally(
                    testRequest._id.toString(),
                    matches.map((match) => ({
                        testListId: match.testListId,
                        sampleCode: sample.sample_code,
                        fromStatuses: [TestRequestTestListStatus.SAMPLED],
                        status: TestRequestTestListStatus.PROCESSING,
                        log: `${
                            TestRequestTestListStatus.PROCESSING
                        } - ${currentTime.toISOString()} - ${username}`,
                    })),
                    session
                );

            if (statusUpdate.matchedCount !== matches.length) {
                throw new ConflictError("Trạng thái mẫu đã thay đổi, không thể phân tích");
            }

            await this.testRequestRepository.updateById(
                testRequest._id.toString(),
                { $set: { updated_by: new Types.ObjectId(userId) } },
                session
            );

            await session.commitTransaction();
        } catch (error) {
            await session.abortTransaction();
            throw error;
        } finally {
            session.endSession();
        }
    };

    countSamplesNotCollected = async () => {
        return await this.sampleRepository.count({
            sample_date: { $exists: false },
        });
    };

    countSamplesNotAnalyzed = async () => {
        return await this.sampleRepository.count({
            sample_date: { $exists: true },
            devices: { $size: 0 },
        });
    };

    countSamplesWaitingForResult = async () => {
        return await this.sampleRepository.count({
            sample_date: { $exists: true },
            devices: { $exists: true, $ne: [] },
            test_result: { $exists: false },
        });
    };

    getDeviceUsageStats = async (startDate?: Date, endDate?: Date) => {
        if (startDate) {
            startDate.setHours(0, 0, 0, 0);
        }
        if (endDate) {
            endDate.setHours(23, 59, 59, 999);
        }

        return await this.sampleRepository.getDeviceUsageStats(
            startDate,
            endDate
        );
    };

    updateSampleAppointment = async (
        userId: string,
        _username: string,
        data: z.infer<typeof UpdateAppointmentSchema>
    ) => {
        const [sample, testRequest] = await Promise.all([
            this.sampleRepository.findById(data.sample_id),
            this.testRequestRepository.findById(data.test_request_id),
        ]);

        if (!sample) {
            throw new NotFoundError("Khong tim thay mau xet nghiem");
        }

        if (!sample.sample_date) {
            throw new ConflictError("Mau chua duoc ghi nhan");
        }

        if (!testRequest) {
            throw new NotFoundError("Khong tim thay chi dinh xet nghiem");
        }

        const matches = this.findCurrentSampleMatches(
            testRequest,
            data.sample_id
        );

        if (matches.length === 0) {
            throw new NotFoundError(
                "Khong tim thay mau xet nghiem trong chi dinh"
            );
        }

        const setUpdates: Record<string, any> = {};

        if (data.near_appointment !== undefined) {
            setUpdates.near_appointment = data.near_appointment;
        }

        if (data.far_appointment !== undefined) {
            setUpdates.far_appointment = data.far_appointment;
        }

        const session = await mongoose.startSession();
        session.startTransaction();

        try {
            const appointmentUpdate =
                await this.testRequestRepository.updateTestListsConditionally(
                    testRequest._id.toString(),
                    matches.map((match) => ({
                        testListId: match.testListId,
                        sampleCode: sample.sample_code,
                        set: setUpdates,
                    })),
                    session
                );

            if (appointmentUpdate.matchedCount !== matches.length) {
                throw new ConflictError("Không thể cập nhật lịch hẹn của mẫu");
            }

            await this.testRequestRepository.updateById(
                testRequest._id.toString(),
                { $set: { updated_by: new Types.ObjectId(userId) } },
                session
            );

            await session.commitTransaction();
        } catch (error) {
            await session.abortTransaction();
            throw error;
        } finally {
            session.endSession();
        }
    };

    cancelSample = async (
        userId: string,
        username: string,
        data: z.infer<typeof CancelSampleSchema>
    ) => {
        const [sample, testRequest] = await Promise.all([
            this.sampleRepository.findById(data.sample_id),
            this.testRequestRepository.findById(data.test_request_id),
        ]);

        if (!sample) {
            throw new NotFoundError("Khong tim thay mau xet nghiem");
        }

        if (!testRequest) {
            throw new NotFoundError("Khong tim thay chi dinh xet nghiem");
        }

        const matches = this.findCurrentSampleMatches(
            testRequest,
            data.sample_id
        );

        if (matches.length === 0) {
            throw new NotFoundError("Khong tim thay mau xet nghiem trong chi dinh");
        }

        this.ensureValidCancelState(matches);

        const session = await mongoose.startSession();
        session.startTransaction();

        try {
            const currentTime = new Date();
            const statusUpdate =
                await this.testRequestRepository.updateTestListsConditionally(
                    testRequest._id.toString(),
                    matches.map((match) => ({
                        testListId: match.testListId,
                        sampleCode: sample.sample_code,
                        fromStatuses:
                            match.status !== undefined ? [match.status] : [],
                        status: TestRequestTestListStatus.CANCELED,
                        log: `${
                            TestRequestTestListStatus.CANCELED
                        } - ${currentTime.toISOString()} - ${username}`,
                    })),
                    session
                );

            if (statusUpdate.matchedCount !== matches.length) {
                throw new ConflictError("Trạng thái mẫu đã thay đổi, không thể hủy");
            }

            await this.testRequestRepository.updateById(
                testRequest._id.toString(),
                { $set: { updated_by: new Types.ObjectId(userId) } },
                session
            );

            await session.commitTransaction();
        } catch (error) {
            await session.abortTransaction();
            throw error;
        } finally {
            session.endSession();
        }
    };
}
