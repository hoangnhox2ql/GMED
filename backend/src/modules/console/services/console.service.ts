import { WorkstationRepository } from "../../device-management/repositories/workstation.repository";
import { KeyRepository } from "../../device-management/repositories/key.repository";
import { KeyDataType } from "../../../types/express";
import { z } from "zod";
import {
    CreateWorkstationSchema,
    GetDeviceTestIndexSchema,
} from "../../console/validations/console.validation";
import ConflictError from "../../../errors/conflict.error";
import mongoose, { Types } from "mongoose";
import { KeyStatus } from "../../device-management/enums/key.enum";
import { CreateTestResultFromConsoleSchema } from "../../console/validations/console.validation";
import { DeviceRepository } from "../../device-management/repositories/device.repository";
import NotFoundError from "../../../errors/not-found.error";
import { DeviceStatus } from "../../device-management/enums/device.enum";
import { SampleRepository } from "../../sample-management/repositories/sample.repository";
import { TestRequestRepository } from "../../test-request-management/repositories/test-request.repository";
import { TestResultRepository } from "../../test-request-management/repositories/test-result.repository";
import { IResult } from "../../test-request-management/interfaces/test-result.interface";
import { TestResultStatus } from "../../../enums/test-result.enum";
import { TestRequestTestListStatus } from "../../../enums/test-request-test-list.enum";
import { TestListRepository } from "../../category-management/repositories/test-list.repository";
import { ITechnicalLink } from "../../device-management/interfaces/device.interface";
import { sendRequest } from "../../../utils/send-request";
import BadGatewayError from "../../../errors/bad-gateway.error";
import HttpException from "../../../errors/http-exception.error";
import ForbiddenError from "../../../errors/forbidden.error";

const RESULT_ACCEPTING_TEST_LIST_STATUSES = new Set<number>([
    TestRequestTestListStatus.SAMPLED,
    TestRequestTestListStatus.PROCESSING,
]);

const BLOCKED_TEST_RESULT_STATUSES = new Set<number>([
    TestResultStatus.REVIEWED,
    TestResultStatus.SENT,
]);

export class ConsoleService {
    private readonly workstationRepository: WorkstationRepository;
    private readonly keyRepository: KeyRepository;
    private readonly deviceRepository: DeviceRepository;
    private readonly sampleRepository: SampleRepository;
    private readonly testRequestRepository: TestRequestRepository;
    private readonly testResultRepository: TestResultRepository;
    private readonly testListRepository: TestListRepository;

    constructor() {
        this.workstationRepository = new WorkstationRepository();
        this.keyRepository = new KeyRepository();
        this.deviceRepository = new DeviceRepository();
        this.sampleRepository = new SampleRepository();
        this.testRequestRepository = new TestRequestRepository();
        this.testResultRepository = new TestResultRepository();
        this.testListRepository = new TestListRepository();
    }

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

    private assertDeviceBelongsToKeyWorkstation(device: any, keyData: KeyDataType) {
        const deviceWorkstation =
            device.workstation?._id?.toString?.() ??
            device.workstation?.toString?.();

        if (
            !keyData.assigned_workstation ||
            !deviceWorkstation ||
            deviceWorkstation !== keyData.assigned_workstation
        ) {
            throw new ForbiddenError(
                "Thiết bị không thuộc workstation đã gắn với key"
            );
        }
    }

    private getCurrentSampleTestLists(testRequest: any, sampleCode: string) {
        return testRequest.test_lists.filter((testList: any) => {
            const latestExecution =
                testList.test_execution?.[testList.test_execution.length - 1];

            return latestExecution?.sample_code === sampleCode;
        });
    }

    private assertTestListsCanReceiveResults(testLists: any[]) {
        const blockedTestList = testLists.find(
            (testList) =>
                !RESULT_ACCEPTING_TEST_LIST_STATUSES.has(testList.status)
        );

        if (blockedTestList) {
            throw new ConflictError(
                "Test list không ở trạng thái sẵn sàng nhận kết quả từ thiết bị"
            );
        }
    }

    private assertTestResultCanReceiveDeviceValue(testResult: any) {
        if (BLOCKED_TEST_RESULT_STATUSES.has(testResult.status)) {
            throw new ConflictError(
                "Kết quả xét nghiệm đã được xử lý, không thể ghi thêm dữ liệu từ thiết bị"
            );
        }
    }

    private async closeConnection(
        deviceCode: string,
        workstationLink: string,
        technicalLink: ITechnicalLink
    ) {
        const { serial, tcp_server, tcp_client } = technicalLink;
        try {
            if (serial) {
                await sendRequest(
                    `${workstationLink}/api/SerialPort/close`,
                    {
                        portName: serial.port,
                    },
                    "Lỗi xảy ra khi đóng cổng serial"
                );
            }
            if (tcp_client) {
                await sendRequest(
                    `${workstationLink}/api/tcp/disconnect`,
                    {
                        server: tcp_client.ip_address,
                        port: tcp_client.port,
                        deviceName: deviceCode,
                    },
                    "Không thể ngắt kết nối TCP client"
                );
            }
            if (tcp_server) {
                await sendRequest(
                    `${workstationLink}/api/TcpServer/stop/`,
                    {},
                    "Không thể ngắt kết nối TCP server"
                );
            }
        } catch (error) {
            if (error instanceof HttpException) {
                throw error;
            }
            throw new BadGatewayError(
                "Timeout khi gửi yêu cầu đến workstation"
            );
        }
    }

    private async activateDevice(
        deviceCode: string,
        workstationLink: string,
        technicalLink: ITechnicalLink
    ) {
        const { serial, tcp_server, tcp_client } = technicalLink;
        try {
            // Kích hoạt kết nối Serial với check = false
            if (serial) {
                const serialConfig = {
                    portName: serial.port,
                    baudRate: serial.baud_rate,
                    parity: serial.parity,
                    DataBits: serial.data_bits,
                    stopBits: serial.stop_bits,
                    deviceName: deviceCode,
                    check: false,
                };

                await sendRequest(
                    `${workstationLink}/api/configsys/serial/listdevice`,
                    serialConfig,
                    "Cấu hình Serial không hợp lệ"
                );

                // Mở cổng Serial
                await sendRequest(
                    `${workstationLink}/api/SerialPort/open`,
                    { portName: serial.port },
                    "Không thể mở cổng Serial"
                );
            }

            // Tương tự cho TCP Client
            if (tcp_client) {
                const tcpConfig = {
                    ip: tcp_client.ip_address,
                    deviceName: deviceCode,
                    check: false,
                };

                await sendRequest(
                    `${workstationLink}/api/configsys/tcp/listdevice`,
                    tcpConfig,
                    "Không thể kích hoạt thiết bị trên workstation (tcp client)"
                );

                // Kết nối TCP client
                await sendRequest(
                    `${workstationLink}/api/tcp/connect`,
                    {
                        server: tcp_client.ip_address,
                        port: tcp_client.port,
                    },
                    "Kết nối TCP client thất bại"
                );
            }

            // Tương tự cho TCP Server
            if (tcp_server) {
                const tcpConfig = {
                    ip: tcp_server.ip_address,
                    deviceName: deviceCode,
                    check: false,
                };

                await sendRequest(
                    `${workstationLink}/api/configsys/tcp/listdevice`,
                    tcpConfig,
                    "Không thể kích hoạt thiết bị trên workstation (tcp client)"
                );
                // Listen TCP server
                await sendRequest(
                    `${workstationLink}/api/TcpServer/listen?check=false`,
                    { ports: [tcp_server.port] },
                    "TCP server không khả dụng"
                );
            }
        } catch (error) {
            if (error instanceof HttpException) {
                throw error;
            }
            throw new BadGatewayError(
                "Timeout khi kích hoạt thiết bị trên workstation"
            );
        }
    }

    createWorkstationFromConsole = async (
        keyData: KeyDataType,
        workstationData: z.infer<typeof CreateWorkstationSchema>
    ) => {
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
                        key: new Types.ObjectId(keyData._id),
                    },
                    session
                );

            const updatedKey = await this.keyRepository.updateWithFilter(
                {
                    _id: new Types.ObjectId(keyData._id),
                    status: KeyStatus.UNUSED,
                    $or: [
                        { assigned_workstation: { $exists: false } },
                        { assigned_workstation: null },
                    ],
                },
                {
                    $set: {
                        status: KeyStatus.USED,
                        used_at: new Date(),
                        end_at: new Date(
                            Date.now() + keyData.exp * 24 * 60 * 60 * 1000
                        ),
                        assigned_workstation: workstation._id,
                        ...(keyData.key_value && {
                            key_value: keyData.key_value,
                        }),
                        ...(keyData.key_hash && { key_hash: keyData.key_hash }),
                        ...(keyData.key_prefix && {
                            key_prefix: keyData.key_prefix,
                        }),
                        ...(keyData.key_suffix && {
                            key_suffix: keyData.key_suffix,
                        }),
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

    createTestResultFromConsole = async (
        keyData: KeyDataType,
        data: z.infer<typeof CreateTestResultFromConsoleSchema>
    ) => {
        const { check, results } = data;

        const existingDevice =
            await this.deviceRepository.findExtendedDeviceByDeviceCode(
                results.device_code
            );
        if (!existingDevice) {
            throw new NotFoundError("Không tìm thấy thiết bị");
        }
        this.assertDeviceBelongsToKeyWorkstation(existingDevice, keyData);

        if (check) {
            if (existingDevice.status !== DeviceStatus.CHECKING) {
                throw new ConflictError(
                    "Thiết bị không ở trạng thái kiểm tra kết nối"
                );
            }

            const { technical_link, workstation } = existingDevice;
            // Ngắt kết nối thiết bị
            await this.closeConnection(
                existingDevice.device_code,
                workstation.workstation_link,
                technical_link
            );

            // Nếu cần kích hoạt lại thiết bị, gọi kích hoạt
            if (existingDevice.old_status === DeviceStatus.ACTIVE) {
                await this.activateDevice(
                    existingDevice.device_code,
                    workstation.workstation_link,
                    technical_link
                );
            }
            return await this.deviceRepository.updateDeviceByCode(
                existingDevice.device_code,
                {
                    status:
                        existingDevice.old_status === DeviceStatus.ACTIVE
                            ? DeviceStatus.ACTIVE
                            : DeviceStatus.INACTIVE,
                    old_status: null,
                }
            );
        } else if (existingDevice.status === DeviceStatus.CHECKING) {
            throw new ConflictError(
                "Thiết bị đang kiểm tra kết nối, không nhận kết quả thật"
            );
        } else if (existingDevice.status !== DeviceStatus.ACTIVE) {
            throw new ConflictError("Thiết bị chưa sẵn sàng nhận kết quả");
        }

        // Kiểm tra barcode
        const sample = await this.sampleRepository.findSampleByCodeWithDevice(
            results.barcode
        );

        if (!sample) {
            throw new NotFoundError("Không tìm thấy yêu cầu ứng với barcode");
        }

        const device = sample.devices.find(
            (d) => d.device_code === results.device_code
        );

        if (!device) {
            throw new NotFoundError("Thiết bị không thuộc yêu cầu này");
        }

        this.assertDeviceBelongsToKeyWorkstation(device, keyData);

        const deviceTestIndexMap = new Map<string, string>();

        for (const deviceTestIndex of device.device_test_indexes) {
            deviceTestIndexMap.set(
                deviceTestIndex.device_test_index,
                deviceTestIndex.test_index.test_index_code
            );
        }

        const resultItems = results.data ?? [];
        const unmappedIndicators = resultItems
            .filter(
                (result) =>
                    !deviceTestIndexMap.has(result.lis_lab_indicator_id)
            )
            .map((result) => result.lis_lab_indicator_id);

        if (unmappedIndicators.length > 0) {
            throw new ConflictError(
                `Chỉ số thiết bị chưa được map: ${Array.from(
                    new Set(unmappedIndicators)
                ).join(", ")}`
            );
        }

        // Transform device test indices to actual LIS test index codes.
        const mappedResults = resultItems.map((result) => {
            return {
                ...result,
                lis_lab_indicator_id: deviceTestIndexMap.get(
                    result.lis_lab_indicator_id
                )!,
                status: false,
            } as IResult;
        });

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

        this.assertTestListsCanReceiveResults(sampleTestListDocs);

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
        testLists.forEach((test) => {
            const indexCodes: string[] = [];
            test.test_indices.forEach((index) => {
                indexCodes.push(index.test_index_code);
            });
            testListIndexMap.set(test._id.toString(), indexCodes);
        });

        // Lọc kết quả trả về từ thiết bị
        // Chỉ lấy những kết quả có index_code nằm trong danh sách của tất cả test lists
        const allIndexCodes = Array.from(testListIndexMap.values()).flat();
        if (allIndexCodes.length === 0) {
            throw new ConflictError("Test list không có chỉ số xét nghiệm");
        }

        let filteredResults = mappedResults.filter((result) =>
            allIndexCodes.includes(result.lis_lab_indicator_id)
        );

        const session = await mongoose.startSession();
        session.startTransaction();

        try {
            const existingTestResult =
                await this.testResultRepository.findTestResultBySampleCode(
                    sample.sample_code
                );
            const testResultStatusLog = `${
                TestResultStatus.IN_REVIEW
            } - ${new Date().toISOString()} - ${device.device_code}`;

            if (existingTestResult) {
                this.assertTestResultCanReceiveDeviceValue(existingTestResult);

                // Update filteredResults by merging with existing device_value
                const existingDeviceValues =
                    existingTestResult.device_value || [];
                filteredResults = [...existingDeviceValues, ...filteredResults];
                await this.testResultRepository.updateById(
                    existingTestResult._id.toString(),
                    {
                        $push: {
                            device_value: { $each: mappedResults },
                            // result_value: filteredResults as IResult[],
                            status_logs: { $each: [testResultStatusLog] },
                        },
                    },
                    session
                );
            } else {
                const testResult =
                    await this.testResultRepository.createWithTransaction(
                        {
                            sample_code: sample.sample_code,
                            device_value: mappedResults,
                            // result_value: filteredResults as IResult[],
                            ordinal_number: sample.ordinal_number,
                            status_logs: [testResultStatusLog],
                        },
                        session
                    );

                await this.sampleRepository.updateById(
                    sample._id.toString(),
                    {
                        test_result: testResult[0]._id,
                    },
                    session
                );
            }

            // Cập nhật trạng thái của các test_list trong test_request có sample tương ứng
            const currentTime = new Date();
            const statusLog = `${
                TestRequestTestListStatus.COMPLETED
            } - ${currentTime.toISOString()} - ${device.device_code}`;

            const updates: {
                testListId: string;
                sampleCode: string;
                fromStatuses: number[];
                status: number;
                log: string;
            }[] = [];

            for (const [testListId, indexCodes] of testListIndexMap) {
                // Check if all index codes in the test list have matching results
                const hasMatchingResults = indexCodes.every((indexCode) =>
                    filteredResults.some(
                        (result) => result.lis_lab_indicator_id === indexCode
                    )
                );

                // console.log(`Test List ID: ${testListId}, Has Matching Results: ${hasMatchingResults}`);

                if (hasMatchingResults) {
                    updates.push({
                        testListId,
                        sampleCode: sample.sample_code,
                        fromStatuses: [
                            TestRequestTestListStatus.SAMPLED,
                            TestRequestTestListStatus.PROCESSING,
                        ],
                        status: TestRequestTestListStatus.COMPLETED,
                        log: statusLog,
                    });
                }
            }

            if (updates.length > 0) {
                const statusUpdate =
                    await this.testRequestRepository.updateTestListsConditionally(
                        testRequest._id.toString(),
                        updates,
                        session
                    );

                if (statusUpdate.matchedCount !== updates.length) {
                    throw new ConflictError(
                        "Trạng thái test list đã thay đổi, không thể ghi kết quả"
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

    getDeviceTestIndexFromConsole = async (
        keyData: KeyDataType,
        data: z.infer<typeof GetDeviceTestIndexSchema>
    ) => {
        const { barcode_id, analyzer_code } = data;

        // Tìm sample theo barcode
        const sample = await this.sampleRepository.findSampleByCodeWithDevice(
            barcode_id
        );

        if (!sample) {
            throw new NotFoundError("Không tìm thấy mẫu với barcode này");
        }

        // Tìm device trong sample theo analyzer_code (device_code)
        const device = sample.devices.find(
            (d) => d.device_code === analyzer_code
        );

        if (!device) {
            throw new NotFoundError("Không tìm thấy thiết bị trong mẫu này");
        }

        // Lấy test request để biết các test list liên quan đến sample này
        this.assertDeviceBelongsToKeyWorkstation(device, keyData);

        const testRequest =
            await this.testRequestRepository.findTestRequestBySampleCode(
                barcode_id
            );

        if (!testRequest) {
            throw new NotFoundError(
                "Không tìm thấy yêu cầu xét nghiệm cho mẫu này"
            );
        }

        // Lấy danh sách test list ID từ test request
        const sampleTestListDocs = this.getCurrentSampleTestLists(
            testRequest,
            sample.sample_code
        );

        const testListIds = sampleTestListDocs.map((testList: any) =>
            testList.test_list.toString()
        );

        if (testListIds.length === 0) {
            throw new NotFoundError("Không tìm thấy test list nào cho mẫu này");
        }

        this.assertTestListsCanReceiveResults(sampleTestListDocs);

        // Lấy chi tiết các test list để biết các test index cần thiết
        const testLists =
            await this.testListRepository.findManyExtendedTestListById(
                testListIds
            );

        // Tạo Set chứa tất cả test index code cần thiết từ các test list
        const requiredTestIndexCodes = new Set<string>();
        testLists.forEach((testList) => {
            testList.test_indices.forEach((testIndex) => {
                requiredTestIndexCodes.add(testIndex.test_index_code);
            });
        });

        // Tạo Set chứa các device test index được yêu cầu
        const deviceTestIndexSet = new Set<string>();

        device.device_test_indexes.forEach((deviceTestIndex) => {
            const testIndexCode = deviceTestIndex.test_index.test_index_code;
            // Chỉ bao gồm những test index được yêu cầu trong test list
            if (requiredTestIndexCodes.has(testIndexCode)) {
                deviceTestIndexSet.add(deviceTestIndex.device_test_index);
            }
        });

        return {
            lis_lab_indicator: Array.from(deviceTestIndexSet),
        };
    };
}
