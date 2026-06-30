import { z } from "zod";
import { TestResultRepository } from "../repositories/test-result.repository";
import {
    CreateTestResult,
    FindTestResultsGroupsQuerySchema,
    UpdateResultValueSchema,
} from "../validations/test-result.validation";
import { DeviceRepository } from "../../device-management/repositories/device.repository";
import NotFoundError from "../../../errors/not-found.error";
import { SampleRepository } from "../../sample-management/repositories/sample.repository";
import { IResult } from "../interfaces/test-result.interface";
import { TestResultStatus } from "../../../enums/test-result.enum";
import mongoose, { Types } from "mongoose";
import { TestRequestRepository } from "../repositories/test-request.repository";
import { buildSortQuery } from "../../../utils/util";
import { TestListRepository } from "../../category-management/repositories/test-list.repository";
import { TestRequestTestListStatus } from "../../../enums/test-request-test-list.enum";
import { TestIndexRepository } from "../../test-index/repositories/test-index.repository";
import { TestRequestStatus } from "../../../enums/test-request.enum";
import ConflictError from "../../../errors/conflict.error";
import BadRequestError from "../../../errors/bad-request.error";

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 50;
const TEST_RESULT_SORT_FIELDS = [
    "sample_date",
    "priority",
    "test_request_code",
    "sample_code",
    "sample_type",
    "created_at",
    "updated_at",
] as const;
const BLOCKED_TEST_RESULT_STATUSES = new Set<number>([
    TestResultStatus.REVIEWED,
    TestResultStatus.SENT,
]);

type ResultContext = {
    sample: any;
    testRequest: any;
    sampleTestListDocs: any[];
    testListIndexMap: Map<string, string[]>;
    expectedIndexCodes: Set<string>;
};

export class TestResultService {
    private readonly testResultRepository: TestResultRepository;
    private readonly deviceRepository: DeviceRepository;
    private readonly sampleRepository: SampleRepository;
    private readonly testRequestRepository: TestRequestRepository;
    private readonly testListRepository: TestListRepository;
    private readonly testIndexRepository: TestIndexRepository;

    constructor() {
        this.testResultRepository = new TestResultRepository();
        this.sampleRepository = new SampleRepository();
        this.deviceRepository = new DeviceRepository();
        this.testRequestRepository = new TestRequestRepository();
        this.testListRepository = new TestListRepository();
        this.testIndexRepository = new TestIndexRepository();
    }

    private buildAllowedSortQuery = (
        sort: string[] | undefined,
        allowedFields: readonly string[]
    ) => {
        const invalidField = sort?.find((field) => {
            const normalizedField = field.startsWith("-")
                ? field.substring(1)
                : field;

            return (
                !/^[a-zA-Z0-9_.]+$/.test(normalizedField) ||
                !allowedFields.includes(normalizedField)
            );
        });

        if (invalidField) {
            throw new BadRequestError(`Trường sắp xếp không hợp lệ: ${invalidField}`);
        }

        return buildSortQuery(sort, allowedFields);
    };

    private getCurrentSampleTestLists(testRequest: any, sampleCode: string) {
        return testRequest.test_lists.filter((testList: any) => {
            const latestExecution =
                testList.test_execution?.[testList.test_execution.length - 1];

            return latestExecution?.sample_code === sampleCode;
        });
    }

    private assertResultIndicatorsBelongToExpected(
        inputValues: { lis_lab_indicator_id: string }[],
        expectedIndexCodes: Set<string>
    ) {
        const unknownIndicators = inputValues
            .map((item) => item.lis_lab_indicator_id)
            .filter((indicatorId) => !expectedIndexCodes.has(indicatorId));

        if (unknownIndicators.length > 0) {
            throw new BadRequestError(
                `Chỉ số xét nghiệm không thuộc mẫu này: ${Array.from(
                    new Set(unknownIndicators)
                ).join(", ")}`
            );
        }
    }

    private async buildResultContext(
        sampleCode: string,
        allowedStatuses?: number[]
    ): Promise<ResultContext> {
        const sample = await this.sampleRepository.findSampleByCodeWithDevice(
            sampleCode
        );

        if (!sample) {
            throw new NotFoundError("Không tìm thấy yêu cầu ứng với barcode");
        }

        if (!sample.sample_date) {
            throw new ConflictError("Mẫu chưa được ghi nhận");
        }

        if (!sample.devices || sample.devices.length === 0) {
            throw new ConflictError("Mẫu chưa được phân tích");
        }

        const testRequest =
            await this.testRequestRepository.findTestRequestBySampleCode(
                sample.sample_code
            );

        if (!testRequest) {
            throw new NotFoundError("Không tìm thấy yêu cầu ứng với barcode");
        }

        const sampleTestListDocs = this.getCurrentSampleTestLists(
            testRequest,
            sample.sample_code
        );

        if (sampleTestListDocs.length === 0) {
            throw new NotFoundError("Không tìm thấy test list nào cho mẫu này");
        }

        if (allowedStatuses) {
            const invalidStatus = sampleTestListDocs.find(
                (testList: any) => !allowedStatuses.includes(testList.status)
            );

            if (invalidStatus) {
                throw new ConflictError(
                    "Test list không ở trạng thái cho phép nhập kết quả"
                );
            }
        }

        const sampleTestLists = sampleTestListDocs.map((testList: any) =>
            testList.test_list.toString()
        );

        const testLists =
            await this.testListRepository.findManyExtendedTestListById(
                sampleTestLists
            );

        if (testLists.length !== sampleTestLists.length) {
            throw new NotFoundError("Không tìm thấy đầy đủ test list của mẫu này");
        }

        const testListIndexMap = new Map<string, string[]>();
        const expectedIndexCodes = new Set<string>();

        testLists.forEach((test) => {
            const indexCodes = test.test_indices.map(
                (index) => index.test_index_code
            );
            indexCodes.forEach((indexCode) => expectedIndexCodes.add(indexCode));
            testListIndexMap.set(test._id.toString(), indexCodes);
        });

        if (expectedIndexCodes.size === 0) {
            throw new ConflictError("Test list không có chỉ số xét nghiệm");
        }

        return {
            sample,
            testRequest,
            sampleTestListDocs,
            testListIndexMap,
            expectedIndexCodes,
        };
    }

    private buildResultValueMap(resultValues: IResult[]) {
        return new Map(
            resultValues.map((result) => [
                result.lis_lab_indicator_id,
                result,
            ])
        );
    }

    private buildCompletedTestListUpdates(
        context: ResultContext,
        resultValues: IResult[],
        username: string
    ) {
        const resultValueMap = this.buildResultValueMap(resultValues);
        const currentTime = new Date();
        const statusByTestListId = new Map(
            context.sampleTestListDocs.map((testList: any) => [
                testList.test_list.toString(),
                testList.status,
            ])
        );

        return Array.from(context.testListIndexMap.entries())
            .filter(([testListId, indexCodes]) =>
                statusByTestListId.get(testListId) ===
                    TestRequestTestListStatus.PROCESSING &&
                indexCodes.every((indexCode) => {
                    const result = resultValueMap.get(indexCode);
                    return Boolean(result?.lab_indicator_value);
                })
            )
            .map(([testListId]) => ({
                testListId,
                sampleCode: context.sample.sample_code,
                fromStatuses: [TestRequestTestListStatus.PROCESSING],
                status: TestRequestTestListStatus.COMPLETED,
                log: `${
                    TestRequestTestListStatus.COMPLETED
                } - ${currentTime.toISOString()} - ${username}`,
            }));
    }

    private buildApprovedTestListUpdates(
        context: ResultContext,
        resultValues: IResult[],
        username: string
    ) {
        const resultValueMap = this.buildResultValueMap(resultValues);
        const currentTime = new Date();
        const statusByTestListId = new Map(
            context.sampleTestListDocs.map((testList: any) => [
                testList.test_list.toString(),
                testList.status,
            ])
        );

        return Array.from(context.testListIndexMap.entries())
            .filter(([testListId, indexCodes]) =>
                [
                    TestRequestTestListStatus.PROCESSING,
                    TestRequestTestListStatus.COMPLETED,
                ].includes(statusByTestListId.get(testListId)) &&
                indexCodes.every((indexCode) => {
                    const result = resultValueMap.get(indexCode);
                    return Boolean(
                        result?.lab_indicator_value && result.status === true
                    );
                })
            )
            .map(([testListId]) => ({
                testListId,
                sampleCode: context.sample.sample_code,
                fromStatuses: [
                    TestRequestTestListStatus.PROCESSING,
                    TestRequestTestListStatus.COMPLETED,
                ],
                status: TestRequestTestListStatus.APPROVED,
                log: `${
                    TestRequestTestListStatus.APPROVED
                } - ${currentTime.toISOString()} - ${username}`,
            }));
    }

    createTestResult = async (
        userId: string,
        username: string,
        data: z.infer<typeof CreateTestResult>
    ) => {
        const context = await this.buildResultContext(data.sample_code, [
            TestRequestTestListStatus.PROCESSING,
        ]);
        this.assertResultIndicatorsBelongToExpected(
            data.result_value,
            context.expectedIndexCodes
        );

        const session = await mongoose.startSession();
        session.startTransaction();

        try {
            const existingTestResult =
                await this.testResultRepository.findTestResultBySampleCode(
                    data.sample_code
                );
            let finalResultValues: IResult[];

            if (existingTestResult) {
                if (BLOCKED_TEST_RESULT_STATUSES.has(existingTestResult.status)) {
                    throw new ConflictError(
                        "Kết quả xét nghiệm đã được xử lý, không thể chỉnh sửa"
                    );
                }

                const updatedResults = data.result_value.map((item) => ({
                    ...item,
                    entered_by: userId,
                    entered_at: new Date(),
                }));

                await this.testResultRepository.updateLabIndicatorValues(
                    existingTestResult._id.toString(),
                    updatedResults,
                    session
                );
                const updatedTestResult =
                    await this.testResultRepository.updateById(
                    existingTestResult._id.toString(),
                    {
                        $push: {
                            status_logs: `${
                                TestResultStatus.IN_REVIEW
                            } - ${new Date().toISOString()} - ${username}`,
                            // status_logs: "test-2"
                        },
                        updated_by: new Types.ObjectId(userId),
                    },
                    session
                );
                finalResultValues = updatedTestResult!.result_value || [];
            } else {
                const resultValuesWithUser = data.result_value.map((item) => ({
                    ...item,
                    entered_by: new Types.ObjectId(userId),
                    entered_at: new Date(),
                }));

                const testResult =
                    await this.testResultRepository.createWithTransaction(
                        {
                            sample_code: data.sample_code,
                            result_value: resultValuesWithUser as IResult[],
                            ordinal_number: context.sample.ordinal_number,
                            status_logs: [
                                `${
                                    TestResultStatus.IN_REVIEW
                                } - ${new Date().toISOString()} - ${username}`,
                            ],
                            created_by: new Types.ObjectId(userId),
                            // status_logs: ["test-1"],
                        },
                        session
                    );

                await this.sampleRepository.updateById(
                    context.sample._id.toString(),
                    {
                        test_result: testResult[0]._id,
                    },
                    session
                );
                finalResultValues = testResult[0].result_value || [];
            }

            const updates = this.buildCompletedTestListUpdates(
                context,
                finalResultValues,
                username
            );

            if (updates.length > 0) {
                const statusUpdate =
                    await this.testRequestRepository.updateTestListsConditionally(
                        context.testRequest._id.toString(),
                        updates,
                        session
                    );

                if (statusUpdate.matchedCount !== updates.length) {
                    throw new ConflictError(
                        "Trạng thái test list đã thay đổi, không thể cập nhật kết quả"
                    );
                }
            }

            await session.commitTransaction();
        } catch (error) {
            await session.abortTransaction();
            throw error;
        } finally {
            await session.endSession();
        }
    };

    listAllTestResults = async (
        query: z.infer<typeof FindTestResultsGroupsQuerySchema>
    ) => {
        const {
            page,
            limit,
            search,
            sort,
            priority,
            sample_type,
            start_date,
            end_date,
        } = query;

        const sortOptions = this.buildAllowedSortQuery(
            sort,
            TEST_RESULT_SORT_FIELDS
        );

        const data =
            await this.testRequestRepository.findAllTestResultWithTestRequest(
                {
                    search,
                    priorities: priority,
                    sampleTypes: sample_type,
                    startDate: start_date,
                    endDate: end_date,
                },
                sortOptions,
                page ?? DEFAULT_PAGE,
                limit ?? DEFAULT_LIMIT
            );
        const total =
            data[0].metadata.length > 0 ? data[0].metadata[0].total : 0;

        return { total, data: data[0].data };
    };

    updateLabIndicatorValues = async (
        userId: string,
        username: string,
        testResultId: string,
        labIndicatorValues: z.infer<typeof UpdateResultValueSchema>
    ) => {
        const testResult = await this.testResultRepository.findById(
            testResultId
        );

        if (!testResult) {
            throw new NotFoundError("Không tìm thấy kết quả xét nghiệm");
        }

        if (
            BLOCKED_TEST_RESULT_STATUSES.has(testResult.status)
        ) {
            throw new ConflictError(
                "Kết quả xét nghiệm đã được xử lý, không thể chỉnh sửa"
            );
        }

        const sampleCode = testResult.sample_code;
        const context = await this.buildResultContext(sampleCode, [
            TestRequestTestListStatus.PROCESSING,
            TestRequestTestListStatus.COMPLETED,
        ]);
        this.assertResultIndicatorsBelongToExpected(
            labIndicatorValues,
            context.expectedIndexCodes
        );

        const existingValueMap = this.buildResultValueMap(
            testResult.result_value || []
        );

        for (const item of labIndicatorValues) {
            if (
                item.status === true &&
                !item.lab_indicator_value &&
                !existingValueMap.get(item.lis_lab_indicator_id)
                    ?.lab_indicator_value
            ) {
                throw new BadRequestError(
                    "Không thể duyệt chỉ số chưa có giá trị"
                );
            }
        }

        const session = await mongoose.startSession();
        session.startTransaction();
        try {
            const updatedLabIndicatorValues = labIndicatorValues.map((item) => {
                if (item.status === true) {
                    return {
                        ...item,
                        ...(item.lab_indicator_value && {
                            entered_by: userId,
                            entered_at: new Date(),
                        }),
                        reviewed_by: userId,
                        reviewed_at: new Date(),
                    };
                }
                return {
                    ...item,
                    ...(item.lab_indicator_value && {
                        entered_by: userId,
                        entered_at: new Date(),
                    }),
                };
            });

            await this.testResultRepository.updateLabIndicatorValues(
                testResultId,
                updatedLabIndicatorValues,
                session
            );

            const updatedTestResult =
                await this.testResultRepository.updateById(
                    testResultId,
                    {
                        $push: {
                            status_logs: `${
                                TestResultStatus.IN_REVIEW
                            } - ${new Date().toISOString()} - ${username}`,
                        },
                        updated_by: new Types.ObjectId(userId),
                    },
                    session
                );

            const allResults = updatedTestResult!.result_value || [];
            const completedUpdates = this.buildCompletedTestListUpdates(
                context,
                allResults,
                username
            );

            if (completedUpdates.length > 0) {
                const completedUpdateResult =
                    await this.testRequestRepository.updateTestListsConditionally(
                        context.testRequest._id.toString(),
                        completedUpdates,
                        session
                    );

                if (
                    completedUpdateResult.matchedCount !==
                    completedUpdates.length
                ) {
                    throw new ConflictError(
                        "Trạng thái test list đã thay đổi, không thể hoàn tất kết quả"
                    );
                }
            }

            const approvedUpdates = this.buildApprovedTestListUpdates(
                context,
                allResults,
                username
            );

            if (approvedUpdates.length > 0) {
                const approvedUpdateResult =
                    await this.testRequestRepository.updateTestListsConditionally(
                        context.testRequest._id.toString(),
                        approvedUpdates,
                        session
                    );

                if (
                    approvedUpdateResult.matchedCount !==
                    approvedUpdates.length
                ) {
                    throw new ConflictError(
                        "Trạng thái test list đã thay đổi, không thể duyệt kết quả"
                    );
                }

                const approvedTestListIds = new Set(
                    approvedUpdates.map((update) => update.testListId)
                );

                const allTestListsApproved =
                    context.testRequest.test_lists.every((testList: any) => {
                        const testListId = testList.test_list.toString();
                        return (
                            testList.status ===
                                TestRequestTestListStatus.APPROVED ||
                            approvedTestListIds.has(testListId)
                        );
                    });

                if (allTestListsApproved) {
                    await this.testRequestRepository.updateById(
                        context.testRequest._id.toString(),
                        {
                            $push: {
                                status_logs: `${
                                    TestRequestStatus.COMPLETED
                                } - ${new Date().toISOString()} - ${username}`,
                            },
                            status: TestRequestStatus.COMPLETED,
                            updated_by: new Types.ObjectId(userId),
                        },
                        session
                    );

                    await this.testResultRepository.updateById(
                        testResultId,
                        {
                            $push: {
                                status_logs: `${
                                    TestResultStatus.REVIEWED
                                } - ${new Date().toISOString()} - ${username}`,
                            },
                            status: TestResultStatus.REVIEWED,
                            updated_by: new Types.ObjectId(userId),
                        },
                        session
                    );
                }
            }

            await session.commitTransaction();
        } catch (error) {
            await session.abortTransaction();
            throw error;
        } finally {
            await session.endSession();
        }
    };
}
