import mongoose, { Types } from "mongoose";

import { z } from "zod";

import NotFoundError from "../../../errors/not-found.error";

import {
    CreateTestRequestFromHISSchema,
    CreateTestRequestSchema,
    FindTestRequestQuerySchema,
    MAX_REQUESTED_TEST_LISTS,
} from "../validations/test-request.validation";
import { UpdateTestRequestSchema } from "../validations/update-test-request.validation";

import * as fs from "fs";
import * as path from "path";
import PizZip from "pizzip";
import Docxtemplater from "docxtemplater";
import { convertDocxToPdf } from "../utils/docx-to-pdf.util";

import { TestRequestRepository } from "../repositories/test-request.repository";
import { TestListRepository } from "../../category-management/repositories/test-list.repository";
import {
    buildSearchFilter,
    buildSortQuery,
    formatDate,
    formatGender,
    formatNormalValue,
} from "../../../utils/util";
import { SampleRepository } from "../../sample-management/repositories/sample.repository";
import { logger } from "../../../config/logger";
import { TestRequestTestListStatus } from "../../../enums/test-request-test-list.enum";
import { ISample } from "../../sample-management/interfaces/sample.interface";
import {
    ITestExecution,
    ITestListDoc,
    ITestRequestDoc,
} from "../interfaces/test-request.interface";
import ConflictError from "../../../errors/conflict.error";

import * as os from "os";
import { PatientRepository } from "../repositories/patient.repository";
import { IPatientInfor } from "../interfaces/test-request.interface";
import BadRequestError from "../../../errors/bad-request.error";
import { TestRequestStatus } from "../../../enums/test-request.enum";
import { SystemConfigService } from "../../system-management/services/system-config.service";

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 50;
const TEST_REQUEST_SORT_FIELDS = [
    "priority",
    "status",
    "request_date",
    "created_at",
    "updated_at",
    "test_request_code",
    "patient_infor.patient_code",
    "patient_infor.patient_name",
] as const;

export class TestRequestService {
    private readonly testRequestRepository: TestRequestRepository;
    private readonly testListRepository: TestListRepository;
    private readonly sampleRepository: SampleRepository;
    private readonly patientRepository: PatientRepository;
    private readonly systemConfigService: SystemConfigService;

    constructor() {
        this.testRequestRepository = new TestRequestRepository();
        this.testListRepository = new TestListRepository();
        this.sampleRepository = new SampleRepository();
        this.patientRepository = new PatientRepository();
        this.systemConfigService = new SystemConfigService();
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

    private assertActiveTestLists(testListDocs: any[]) {
        const inactiveTestList = testListDocs.find(
            (testList) => testList.status === false
        );

        if (inactiveTestList) {
            throw new BadRequestError(
                `Dịch vụ xét nghiệm không hoạt động: ${inactiveTestList.test_list_code}`
            );
        }
    }

    private async expandTestListTree(initialTestListDocs: any[]) {
        const allTestListDocs = [...initialTestListDocs];
        const visitedIds = new Set(
            initialTestListDocs.map((testList) => testList._id.toString())
        );
        let idsToProcess = [...visitedIds];
        let depth = 0;

        while (idsToProcess.length > 0) {
            depth += 1;
            if (depth > 10) {
                throw new BadRequestError(
                    "Cấu hình cây dịch vụ xét nghiệm vượt quá độ sâu cho phép"
                );
            }

            const childrenTestLists = await this.testListRepository
                .findChildren(idsToProcess)
                .lean();
            const newChildren = childrenTestLists.filter((testList) => {
                const id = testList._id.toString();
                if (visitedIds.has(id)) {
                    return false;
                }
                visitedIds.add(id);
                return true;
            });

            if (visitedIds.size > MAX_REQUESTED_TEST_LISTS) {
                throw new BadRequestError(
                    `Không được chọn quá ${MAX_REQUESTED_TEST_LISTS} dịch vụ xét nghiệm`
                );
            }

            allTestListDocs.push(...newChildren);
            idsToProcess = newChildren.map((testList) =>
                testList._id.toString()
            );
        }

        this.assertActiveTestLists(allTestListDocs);
        return allTestListDocs;
    }

    private async resolveActiveTestListsByIds(testListIds: string[]) {
        const uniqueTestListIds = Array.from(new Set(testListIds));
        if (uniqueTestListIds.length === 0) {
            throw new BadRequestError("Cần chọn ít nhất một dịch vụ xét nghiệm");
        }

        const testListDocs = await this.testListRepository
            .findByIds(uniqueTestListIds)
            .lean();

        if (testListDocs.length !== uniqueTestListIds.length) {
            throw new NotFoundError("Một số dịch vụ xét nghiệm không tồn tại");
        }

        this.assertActiveTestLists(testListDocs);
        return this.expandTestListTree(testListDocs);
    }

    private async resolveActiveTestListsByCodes(testListCodes: string[]) {
        const uniqueTestListCodes = Array.from(new Set(testListCodes));
        if (uniqueTestListCodes.length === 0) {
            throw new BadRequestError("Cần chọn ít nhất một dịch vụ xét nghiệm");
        }

        const testListDocs = await this.testListRepository
            .findByCodes(uniqueTestListCodes)
            .lean();
        const matchedCodes = new Set(
            testListDocs.map((testList) => testList.test_list_code)
        );

        if (
            matchedCodes.size !== uniqueTestListCodes.length ||
            testListDocs.length !== matchedCodes.size
        ) {
            throw new NotFoundError("Một số dịch vụ xét nghiệm không tồn tại");
        }

        this.assertActiveTestLists(testListDocs);
        return this.expandTestListTree(testListDocs);
    }

    createTestRequest = async (
        userId: string,
        userName: string,
        data: z.infer<typeof CreateTestRequestSchema>
    ) => {
        const { test_request, test_lists } = data;

        const session = await mongoose.startSession();
        session.startTransaction();

        try {
            if (test_request.test_request_code) {
                const isTestRequestCodeExist =
                    await this.testRequestRepository.findTestRequestByCode(
                        test_request.test_request_code
                    );

                if (isTestRequestCodeExist) {
                    throw new ConflictError(
                        "Test Request Code is already exist"
                    );
                }
            }

            // Handle patient information based on patient_code
            let patientInfo = { ...test_request.patient_infor } as Omit<
                IPatientInfor,
                "patient_code"
            > & {
                patient_code?: string;
            };

            let needPatientCreation = false;
            if (patientInfo.patient_code) {
                // Check if patient exists
                const existingPatient =
                    await this.patientRepository.findPatientByCode(
                        patientInfo.patient_code
                    );

                if (existingPatient) {
                    // Use existing patient's core demographics and merge with new data
                    patientInfo = {
                        ...patientInfo,
                        patient_name: existingPatient.patient_name,
                        dob: existingPatient.dob,
                        gender: existingPatient.gender,
                        // Update address if provided, otherwise use existing
                        address: patientInfo.address || existingPatient.address,
                        // Update phone if provided, otherwise use existing
                        phone: patientInfo.phone || existingPatient.phone,
                        // Update other fields if provided, otherwise use existing
                        height:
                            patientInfo.height !== undefined
                                ? patientInfo.height
                                : existingPatient.height,
                        weight:
                            patientInfo.weight !== undefined
                                ? patientInfo.weight
                                : existingPatient.weight,
                        // Insurance info is special since it's formatted as a string
                        insurance_info:
                            patientInfo.insurance_info ||
                            existingPatient.insurance_info,
                    };

                    // Update patient with any new information
                    await this.patientRepository.updateById(
                        existingPatient._id.toString(),
                        {
                            address: patientInfo.address,
                            phone: patientInfo.phone,
                            height: patientInfo.height,
                            weight: patientInfo.weight,
                            insurance_info: patientInfo.insurance_info,
                            updated_by: new Types.ObjectId(userId),
                        },
                        session
                    );
                } else {
                    throw new NotFoundError(
                        "Không tìm thấy bệnh nhân với mã đã gửi"
                    );
                }
            } else {
                // If patient_code is not provided, we need to create a new patient
                needPatientCreation = true;
            }

            if (needPatientCreation) {
                // Create a new patient if patient_code doesn't exist
                // Need to ensure all required fields are present
                if (
                    !patientInfo.patient_name ||
                    !patientInfo.dob ||
                    patientInfo.gender === undefined
                ) {
                    throw new BadRequestError(
                        "Tên bệnh nhân, ngày sinh và giới tính là bắt buộc khi tạo bệnh nhân mới"
                    );
                }

                const newPatient =
                    await this.patientRepository.createWithTransaction(
                        {
                            patient_code: patientInfo.patient_code,
                            patient_name: patientInfo.patient_name,
                            dob: patientInfo.dob,
                            gender: patientInfo.gender,
                            address: patientInfo.address,
                            phone: patientInfo.phone,
                            height: patientInfo.height,
                            weight: patientInfo.weight,
                            insurance_info: patientInfo.insurance_info,
                            created_by: new Types.ObjectId(userId),
                        },
                        session
                    );

                patientInfo.patient_code = newPatient[0].patient_code; // Ensure patient_code is set for the new patient
            }

            const testListDocs = await this.resolveActiveTestListsByIds(
                test_lists
            );

            const filteredTestListDocs = testListDocs.filter(
                (testList) => testList.sample_type
            );

            if (filteredTestListDocs.length === 0) {
                throw new BadRequestError(
                    "Cần chọn ít nhất một dịch vụ xét nghiệm có loại mẫu"
                );
            }

            // 2. Nhóm TestList theo SampleType

            const sampleTypeMap = new Map<
                string,
                ISample & { _id: Types.ObjectId }
            >(); // Key: SampleTypeId, Value: SampleId
            const testRequestTestListData = filteredTestListDocs.map(
                (testList) => ({
                    test_list_name: testList.test_list_name,
                    test_list_code: testList.test_list_code,
                    status_logs: [
                        `${
                            TestRequestTestListStatus.WAITINGFORSAMPLING
                        } - ${new Date().toISOString()} - ${userName}`,
                    ],
                    status: TestRequestTestListStatus.WAITINGFORSAMPLING,
                    test_list: testList._id,
                    sample_type: testList.sample_type as Types.ObjectId,
                })
            );

            // 3. Tạo Sample cho từng SampleType
            const sampleTypes = [
                ...new Set(
                    filteredTestListDocs.map((testList) =>
                        testList.sample_type?.toString()
                    )
                ),
            ];

            const sampleData = sampleTypes.map((sampleType) => ({
                sample_type: new Types.ObjectId(sampleType),
                created_by: new Types.ObjectId(userId),
            }));

            const sampleDocs = await this.sampleRepository.createMany(
                sampleData,
                session
            );

            sampleDocs.forEach((doc) => {
                sampleTypeMap.set(doc.sample_type.toString(), doc);
            });

            // 4. Gán Sample vào TestRequestTestList
            const updatedTestRequestTestListData = testRequestTestListData.map(
                (testList) => {
                    const { sample_type, ...testListWithoutSampleType } =
                        testList;
                    return {
                        ...testListWithoutSampleType,
                        test_execution: [
                            {
                                sample: sampleTypeMap.get(
                                    sample_type.toString()
                                )?._id as Types.ObjectId,
                                sample_code: sampleTypeMap.get(
                                    sample_type.toString()
                                )?.sample_code as string,
                            },
                        ] as ITestExecution[],
                    };
                }
            );

            // 5. Tạo TestRequest
            const testRequestDoc =
                await this.testRequestRepository.createWithTransaction(
                    {
                        ...test_request,
                        status_logs: [
                            `${
                                TestRequestStatus.PROCESSING
                            } - ${new Date().toISOString()} - ${userName}`,
                        ],
                        patient_infor: patientInfo as IPatientInfor, // Use updated patient info
                        test_lists: updatedTestRequestTestListData,
                        created_by: new Types.ObjectId(userId),
                    },
                    session
                );

            await session.commitTransaction();

            return testRequestDoc;
        } catch (error) {
            await session.abortTransaction();
            throw error;
        } finally {
            session.endSession();
        }
    };

    createTestRequestFromHIS = async (
        data: z.infer<typeof CreateTestRequestFromHISSchema>
    ) => {
        const { test_request, test_lists } = data;

        const session = await mongoose.startSession();
        session.startTransaction();

        try {
            if (test_request.test_request_code) {
                const isTestRequestCodeExist =
                    await this.testRequestRepository.findTestRequestByCode(
                        test_request.test_request_code
                    );

                if (isTestRequestCodeExist) {
                    throw new ConflictError(
                        "Test Request Code is already exist"
                    );
                }
            }

            // Handle patient information based on patient_code
            let patientInfo = { ...test_request.patient_infor } as Omit<
                IPatientInfor,
                "patient_code"
            > & {
                patient_code?: string;
            };

            let needPatientCreation = false;
            const existingPatient = patientInfo.external_patient_code
                ? await this.patientRepository.findPatientByExternalCode(
                      patientInfo.external_patient_code
                  )
                : null;

            if (existingPatient) {
                patientInfo = {
                    ...patientInfo,
                    patient_code: existingPatient.patient_code,
                    patient_name:
                        patientInfo.patient_name ||
                        existingPatient.patient_name,
                    dob: patientInfo.dob || existingPatient.dob,
                    gender:
                        patientInfo.gender !== undefined
                            ? patientInfo.gender
                            : existingPatient.gender,
                    address: patientInfo.address || existingPatient.address,
                    phone: patientInfo.phone || existingPatient.phone,
                    height:
                        patientInfo.height !== undefined
                            ? patientInfo.height
                            : existingPatient.height,
                    weight:
                        patientInfo.weight !== undefined
                            ? patientInfo.weight
                            : existingPatient.weight,
                    insurance_info:
                        patientInfo.insurance_info ||
                        existingPatient.insurance_info,
                };

                await this.patientRepository.updateById(
                    existingPatient._id.toString(),
                    {
                        patient_name: patientInfo.patient_name,
                        dob: patientInfo.dob,
                        gender: patientInfo.gender,
                        address: patientInfo.address,
                        phone: patientInfo.phone,
                        height: patientInfo.height,
                        weight: patientInfo.weight,
                        insurance_info: patientInfo.insurance_info,
                        external_patient_code: patientInfo.external_patient_code,
                    },
                    session
                );
            } else {
                needPatientCreation = true;
            }

            if (needPatientCreation) {
                // Create a new patient if patient_code doesn't exist
                // Need to ensure all required fields are present
                if (
                    !patientInfo.patient_name ||
                    !patientInfo.dob ||
                    patientInfo.gender === undefined
                ) {
                    throw new BadRequestError(
                        "Tên bệnh nhân, ngày sinh và giới tính là bắt buộc khi tạo bệnh nhân mới"
                    );
                }

                const newPatient =
                    await this.patientRepository.createWithTransaction(
                        {
                            external_patient_code:
                                patientInfo.external_patient_code,
                            patient_name: patientInfo.patient_name,
                            dob: patientInfo.dob,
                            gender: patientInfo.gender,
                            address: patientInfo.address,
                            phone: patientInfo.phone,
                            height: patientInfo.height,
                            weight: patientInfo.weight,
                            insurance_info: patientInfo.insurance_info,
                        },
                        session
                    );

                patientInfo.patient_code = newPatient[0].patient_code; // Ensure patient_code is set for the new patient
            }

            const testListDocs = await this.resolveActiveTestListsByCodes(
                test_lists
            );

            const filteredTestListDocs = testListDocs.filter(
                (testList) => testList.sample_type
            );

            if (filteredTestListDocs.length === 0) {
                throw new BadRequestError(
                    "Cần chọn ít nhất một dịch vụ xét nghiệm có loại mẫu"
                );
            }

            // 2. Nhóm TestList theo SampleType

            const sampleTypeMap = new Map<
                string,
                ISample & { _id: Types.ObjectId }
            >(); // Key: SampleTypeId, Value: SampleId
            const testRequestTestListData = filteredTestListDocs.map(
                (testList) => ({
                    test_list_name: testList.test_list_name,
                    test_list_code: testList.test_list_code,
                    status_logs: [
                        `${
                            TestRequestTestListStatus.WAITINGFORSAMPLING
                        } - ${new Date().toISOString()} - HIS`,
                    ],
                    status: TestRequestTestListStatus.WAITINGFORSAMPLING,
                    test_list: testList._id,
                    sample_type: testList.sample_type as Types.ObjectId,
                })
            );

            // 3. Tạo Sample cho từng SampleType
            const sampleTypes = [
                ...new Set(
                    filteredTestListDocs.map((testList) =>
                        testList.sample_type?.toString()
                    )
                ),
            ];

            const sampleData = sampleTypes.map((sampleType) => ({
                sample_type: new Types.ObjectId(sampleType),
            }));

            const sampleDocs = await this.sampleRepository.createMany(
                sampleData,
                session
            );

            sampleDocs.forEach((doc) => {
                sampleTypeMap.set(doc.sample_type.toString(), doc);
            });

            // 4. Gán Sample vào TestRequestTestList
            const updatedTestRequestTestListData = testRequestTestListData.map(
                (testList) => {
                    const { sample_type, ...testListWithoutSampleType } =
                        testList;
                    return {
                        ...testListWithoutSampleType,
                        test_execution: [
                            {
                                sample: sampleTypeMap.get(
                                    sample_type.toString()
                                )?._id as Types.ObjectId,
                                sample_code: sampleTypeMap.get(
                                    sample_type.toString()
                                )?.sample_code as string,
                            },
                        ] as ITestExecution[],
                    };
                }
            );

            // 5. Tạo TestRequest
            const testRequestDoc =
                await this.testRequestRepository.createWithTransaction(
                    {
                        ...test_request,
                        status_logs: [
                            `${
                                TestRequestStatus.PROCESSING
                            } - ${new Date().toISOString()} - HIS`,
                        ],
                        patient_infor: patientInfo as IPatientInfor, // Use updated patient info
                        test_lists: updatedTestRequestTestListData,
                    },
                    session
                );

            await session.commitTransaction();

            return testRequestDoc;
        } catch (error) {
            await session.abortTransaction();
            throw error;
        } finally {
            session.endSession();
        }
    };

    listAllTestRequests = async (
        query: z.infer<typeof FindTestRequestQuerySchema>
    ) => {
        const {
            search,
            sort,
            page,
            limit,
            priority,
            status,
            start_date,
            end_date,
        } = query;

        const filter = buildSearchFilter(
            search,
            [
                "test_request_code",
                "patient_infor.patient_name",
                "patient_infor.patient_code",
            ],
            { priority, status },
            { field: "request_date", from: start_date, to: end_date }
        );

        const sortOptions = this.buildAllowedSortQuery(
            sort,
            TEST_REQUEST_SORT_FIELDS
        );

        const total = await this.testRequestRepository.count(filter);

        const testRequests = await this.testRequestRepository.findAll(
            filter,
            sortOptions,
            page ?? DEFAULT_PAGE,
            limit ?? DEFAULT_LIMIT
        );

        return { total, testRequests };
    };

    getTestRequestById = async (testRequestId: string) => {
        const testRequest =
            await this.testRequestRepository.findExtendedTestRequestById(
                testRequestId
            );

        if (!testRequest) {
            throw new NotFoundError("Không tìm thấy yêu cầu nào");
        }

        return testRequest;
    };

    getTestRequestDetails = async (id: string) => {
        const result = (
            await this.testRequestRepository.getTestRequestFullDetails(id)
        )[0];

        if (!result || !result.test_request) {
            throw new NotFoundError("Không tìm thấy yêu cầu nào");
        }

        return result;
    };

    getTestRequestDetailsWithSample = async (
        sampleCode: string
    ) => {
        const result = (
            await this.testRequestRepository.getTestRequestDetailsWithSample(
                sampleCode
            )
        )[0];

        if (!result || !result.test_request) {
            throw new NotFoundError("Không tìm thấy yêu cầu nào");
        }

        return result;
    };

    private getBundledReportTemplatePath = () =>
        path.resolve(__dirname, "../templates", "ReportTemplate.docx");

    private resolveReportTemplatePath = async () => {
        const defaultTemplatePath = this.getBundledReportTemplatePath();
        const configuredTemplate = await this.systemConfigService.getDefaultReportTemplateFilename();
        const configuredFilename = configuredTemplate ? path.basename(configuredTemplate) : null;

        if (!configuredFilename) {
            return defaultTemplatePath;
        }

        const configuredTemplatePath = path.resolve(
            process.cwd(),
            "uploads",
            "templates",
            configuredFilename
        );

        if (fs.existsSync(configuredTemplatePath)) {
            return configuredTemplatePath;
        }

        logger.warn("Configured report template not found, using bundled fallback", {
            configuredFilename,
            configuredTemplatePath,
            defaultTemplatePath,
        });

        return defaultTemplatePath;
    };

    exportDoc = async (id: string, convertPDF: boolean = false) => {
        const result = (
            await this.testRequestRepository.getTestRequestFullDetails(id)
        )[0] as ITestRequestDoc;

        if (!result || !result.test_request) {
            throw new NotFoundError("Không tìm thấy yêu cầu nào");
        }

        try {
            const templatePath = await this.resolveReportTemplatePath();

            // Đọc file template
            const content = await fs.promises.readFile(templatePath, "binary");
            const zip = new PizZip(content);
            const doc = new Docxtemplater(zip, {
                paragraphLoop: true,
                linebreaks: true,
            });

            const templateData = this.prepareTemplateData(result);

            doc.render(templateData);

            // Tạo buffer từ kết quả
            let buffer = doc.getZip().generate({
                type: "nodebuffer",
                compression: "DEFLATE",
            });

            if (convertPDF) {
                let tempDir: string | null = null;
                try {
                    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "lis-report-"));
                    const tempDocxPath = path.join(tempDir, "report.docx");
                    const tempPdfPath = path.join(tempDir, "report.pdf");

                    await fs.promises.writeFile(tempDocxPath, buffer);

                    // Runs unoconv asynchronously under a concurrency limit so the
                    // conversion never blocks the event loop (see docx-to-pdf.util).
                    await convertDocxToPdf(tempDocxPath, tempPdfPath);

                    // Đọc file PDF
                    buffer = await fs.promises.readFile(tempPdfPath);
                } catch (error) {
                    logger.error("Error converting report to PDF:", error);
                    throw new Error("Error converting report to PDF");
                } finally {
                    if (tempDir) {
                        await fs.promises.rm(tempDir, {
                            recursive: true,
                            force: true,
                        });
                    }
                }
            }

            return {
                fileName: `${
                    templateData.test_request_code
                }_${templateData.patient_name
                    .replace(/[\s<>:"/\\|?*]+/g, "_")
                    .normalize("NFD")
                    .replace(
                        /[\u0300-\u036f]/g,
                        ""
                    )}_${templateData.report_date.replace(
                    /[\s<>:"/\\|?*]+/g,
                    "_"
                )}`,
                buffer,
            };
        } catch (error) {
            logger.error("Error generating report document:", error);
            throw new Error("Error generating document");
        }
    };

    private prepareTemplateData(result: ITestRequestDoc) {
        const { test_request, sample_collection, test_results } = result;

        // Định dạng lại dữ liệu để phù hợp với các tags trong template
        return {
            // Thông tin phiếu yêu cầu
            test_request_code: test_request.test_request_code,

            // Thông tin bệnh nhân
            patient_name: test_request.patient_infor?.patient_name || "",
            dob: formatDate(test_request.patient_infor?.dob, false),
            gender: formatGender(test_request.patient_infor?.gender),
            address: test_request.patient_infor?.address || "",
            insurance_info: test_request.patient_infor.insurance_info
                ? test_request.patient_infor.insurance_info.split(" - ")[0]
                : "",

            // Thông tin bác sĩ
            diagnostic: test_request.doctor_infor?.diagnostic || "",
            doctor_name: test_request.doctor_infor?.doctor_name || "",
            department: test_request.doctor_infor?.department || "",

            sample_collection: sample_collection.map((sample) => {
                return {
                    sample_type: sample.sample_type,
                    sample_date: formatDate(sample.sample_date),
                    sample_by:
                        sample.status_logs
                            .filter((log) =>
                                log.startsWith(
                                    TestRequestTestListStatus.SAMPLED.toString()
                                )
                            )
                            .pop()
                            ?.split(" - ")[2] || "",
                };
            }),

            // Dữ liệu cho bảng xét nghiệm
            test_results: test_results.map((result) => ({
                test_list_name: result.test_list_name,
                sample_code: result.sample_code,
                sample_type: result.sample_type,

                // Dữ liệu cho bảng kết quả chi tiết
                results: result.results.map((item) => ({
                    indicator_id: item.lis_lab_indicator_id,
                    value: item.lab_indicator_value || "",
                    unit: item.unit || "",
                    normal_value: item.ranges?.normal_values || "",
                    note: "",
                })),
            })),

            // Thêm ngày xuất báo cáo
            report_date: formatDate(new Date()),
        };
    }

    countTestRequestsToday = async () => {
        const startOfDay = new Date();
        startOfDay.setHours(0, 0, 0, 0);
        const endOfDay = new Date();
        endOfDay.setHours(23, 59, 59, 999);

        return await this.testRequestRepository.count({
            created_at: { $gte: startOfDay, $lte: endOfDay },
        });
    };

    getTestRequestStats = async (
        type: "request" | "sample",
        groupBy: "day" | "month",
        startDate?: Date,
        endDate?: Date
    ) => {
        // Ensure we're working with the full day range
        if (startDate) startDate.setHours(0, 0, 0, 0);
        if (endDate) endDate.setHours(23, 59, 59, 999);

        // Get stats based on type
        if (type === "request") {
            return await this.testRequestRepository.getTestRequestStats(
                groupBy,
                startDate,
                endDate
            );
        } else {
            return await this.testRequestRepository.getSampleStatsPie(
                startDate,
                endDate
            );
        }
    };

    getTestServicesRatio = async (startDate?: Date, endDate?: Date) => {
        // Nếu có startDate và endDate, đảm bảo chúng bao trọn toàn bộ ngày
        if (startDate) {
            startDate.setHours(0, 0, 0, 0);
        }
        if (endDate) {
            endDate.setHours(23, 59, 59, 999);
        }

        // Lấy thống kê tỷ lệ dịch vụ
        return await this.testRequestRepository.getTestServicesRatio(
            startDate,
            endDate
        );
    };

    updateTestRequest = async (
        testRequestId: string,
        userId: string,
        userName: string,
        data: z.infer<typeof UpdateTestRequestSchema>
    ) => {
        // Get existing test request to validate update operations
        const existingTestRequest = await this.testRequestRepository.findById(testRequestId).lean();
        
        if (!existingTestRequest) {
            throw new NotFoundError("Chỉ định xét nghiệm không tồn tại");
        }

        const { test_request, test_lists } = data;
        
        // Check if any test list has status >= COMPLETED (4)
        // If so, block all updates except adding/removing test lists with status < SAMPLED (2)
        const hasCompletedTest = existingTestRequest.test_lists.some(
            testList => testList.status >= TestRequestTestListStatus.COMPLETED
        );

        const session = await mongoose.startSession();
        session.startTransaction();

        try {            
            // Handle test lists modifications
            if (test_lists) {
                // Find existing test lists
                const currentTestListIds = existingTestRequest.test_lists.map(tl => tl.test_list.toString());
                
                // Calculate additions and removals based on the difference between current and new lists
                const testListsToAdd = test_lists.filter(id => !currentTestListIds.includes(id));
                const testListsToRemove = currentTestListIds.filter(id => !test_lists.includes(id));
                
                // Check if any test list to be removed has status >= SAMPLED
                const cannotRemoveIds: string[] = [];
                const testListsToActuallyRemove: string[] = [];
                
                for (const testListId of testListsToRemove) {
                    const matchingTestList = existingTestRequest.test_lists.find(
                        tl => tl.test_list.toString() === testListId
                    );
                    
                    if (matchingTestList) {
                        if (matchingTestList.status < TestRequestTestListStatus.SAMPLED) {
                            testListsToActuallyRemove.push(testListId);
                        } else {
                            cannotRemoveIds.push(testListId);
                        }
                    }
                }
                
                if (cannotRemoveIds.length > 0) {
                    throw new BadRequestError(
                        `Không thể xóa các dịch vụ xét nghiệm đã được lấy mẫu: ${cannotRemoveIds.join(', ')}`
                    );
                }
                let addedTestListIds: string[] = [];
                  // Process additions if any
                if (testListsToAdd.length > 0) {
                    const allTestListDocs =
                        await this.resolveActiveTestListsByIds(testListsToAdd);

                    // Filter test lists that have sample types
                    const filteredTestListDocs = allTestListDocs.filter(
                        (testList) =>
                            testList.sample_type &&
                            !currentTestListIds.includes(
                                testList._id.toString()
                            )
                    );
                    addedTestListIds = filteredTestListDocs.map((testList) =>
                        testList._id.toString()
                    );

                    // 2. Create samples for each sample type
                    const sampleTypeMap = new Map<string, any>(); 
                    // Key: SampleTypeId, Value: SampleData
                      
                    // Get unique sample types                    
                    // Get all sample types that need samples
                    const sampleTypesArray = filteredTestListDocs
                        .map((testList) => testList.sample_type?.toString())
                        .filter((sampleType): sampleType is string => sampleType !== undefined);
                    
                    // Create a Set to ensure uniqueness
                    const sampleTypesSet = new Set<string>(sampleTypesArray);

                    // Create a map to track which sample types we can reuse existing samples for
                    // First, check for existing samples that can be reused
                    const existingSampleMap = new Map<string, any>();                    // Get existing test lists with samples that are not in CANCELED state
                    // This is part of the optimization to reuse existing samples
                    const existingValidSamples = existingTestRequest.test_lists
                        // Only consider test lists that are not canceled and have test execution data
                        .filter(tl => tl.status !== TestRequestTestListStatus.CANCELED && tl.test_execution && tl.test_execution.length > 0)
                        .map(tl => {
                            // Find the test list document to get the sample type
                            // Since we might not have all test list documents in allTestListDocs,
                            // we'll get the test list details separately and asynchronously later if needed
                            const testListDoc = allTestListDocs.find(doc => doc._id?.toString() === tl.test_list?.toString());                            if (testListDoc && testListDoc.sample_type) {
                                return {
                                    testList: tl,
                                    sampleType: testListDoc.sample_type.toString(),
                                    sample: tl.test_execution[0]  // Just get the first test execution entry
                                };
                            }
                            return null;
                        })
                        .filter(entry => entry !== null);
                        
                    // For any test lists where we couldn't find the sample type, we'll need to fetch them
                    // We do this synchronously now since we're in an async method
                    const needFetching = existingTestRequest.test_lists
                        .filter(tl => tl.status !== TestRequestTestListStatus.CANCELED && 
                                tl.test_execution && 
                                tl.test_execution.length > 0 &&
                                !existingValidSamples.some(vs => vs.testList.test_list.toString() === tl.test_list.toString())
                        );
                        
                    // If we have test lists that need fetching, get their details
                    if (needFetching.length > 0) {
                        const testListIds = needFetching.map(tl => tl.test_list.toString());
                        const fetchedTestLists = await this.testListRepository.findByIds(testListIds);
                        
                        // Add these to our existingValidSamples
                        fetchedTestLists.forEach(testListDoc => {
                            const matchingTestList = needFetching.find(
                                tl => tl.test_list.toString() === testListDoc._id.toString()
                            );
                            
                            if (matchingTestList && testListDoc.sample_type) {
                                existingValidSamples.push({
                                    testList: matchingTestList,
                                    sampleType: testListDoc.sample_type.toString(),
                                    sample: matchingTestList.test_execution[0]
                                });
                            }
                        });
                    }

                    // Group existing samples by sample type for reuse
                    existingValidSamples.forEach(entry => {
                        if (!existingSampleMap.has(entry.sampleType)) {
                            existingSampleMap.set(entry.sampleType, entry.sample);
                        }
                    });                    
                    
                    // Determine which sample types need new samples
                    const sampleTypesNeedingNewSamples = Array.from(sampleTypesSet).filter(
                        (sampleType: string) => !existingSampleMap.has(sampleType)
                    );                    
                    
                    // Create new samples only for types that don't have reusable samples
                    const sampleData = sampleTypesNeedingNewSamples.map((sampleType: string) => ({
                        sample_type: new Types.ObjectId(sampleType),
                        created_by: new Types.ObjectId(userId),
                    }));

                    // Create samples
                    if (sampleData.length > 0) {
                        const sampleDocs = await this.sampleRepository.createMany(
                            sampleData,
                            session
                        );

                        sampleDocs.forEach((doc) => {
                            sampleTypeMap.set(doc.sample_type.toString(), doc);
                        });
                    }
                    
                    // Copy existing samples to the sampleTypeMap for reuse
                    // This is the key optimization: we're reusing samples for unchanged test lists
                    // with matching sample types, avoiding unnecessary sample creation
                    existingSampleMap.forEach((sample, sampleType) => {
                        sampleTypeMap.set(sampleType, {
                            _id: sample.sample,
                            sample_code: sample.sample_code                        });
                    });
                    
                    // 3. Prepare test list data with sample execution info
                    const newTestLists = filteredTestListDocs.map((testList) => {
                        const testListData: ITestListDoc = {
                            test_list_name: testList.test_list_name,
                            test_list_code: testList.test_list_code,
                            status_logs: [`${TestRequestTestListStatus.WAITINGFORSAMPLING} - ${new Date().toISOString()} - ${userName}`],
                            status: TestRequestTestListStatus.WAITINGFORSAMPLING,
                            test_list: testList._id,
                            test_execution: [],
                        };
                        
                        // If the test list has a sample type and we have a sample for it (either new or reused)
                        if (testList.sample_type && sampleTypeMap.has(testList.sample_type.toString())) {
                            const sample = sampleTypeMap.get(testList.sample_type.toString());
                            testListData.test_execution = [{
                                ordinal_number: 1,
                                sample: sample._id,
                                sample_code: sample.sample_code,
                            }];
                        }
                        
                        return testListData;
                    });
                    
                    // 4. Add the new test lists to the test request
                    await this.testRequestRepository.updateById(
                        testRequestId,
                        { $push: { test_lists: { $each: newTestLists } } },
                        session
                    );
                }

                const remainingActiveTestListIds = existingTestRequest.test_lists
                    .filter(
                        (testList) =>
                            testList.status !==
                                TestRequestTestListStatus.CANCELED &&
                            !testListsToActuallyRemove.includes(
                                testList.test_list.toString()
                            )
                    )
                    .map((testList) => testList.test_list.toString());

                if (
                    new Set([
                        ...remainingActiveTestListIds,
                        ...addedTestListIds,
                    ]).size === 0
                ) {
                    throw new BadRequestError(
                        "Chỉ định xét nghiệm phải còn ít nhất một dịch vụ hoạt động"
                    );
                }
                
                // Process removals if any
                if (testListsToActuallyRemove.length > 0) {
                    await this.testRequestRepository.updateById(
                        testRequestId,
                        { 
                            $pull: { 
                                test_lists: { 
                                    test_list: { $in: testListsToActuallyRemove },
                                    status: { $lt: TestRequestTestListStatus.SAMPLED }
                                } 
                            } 
                        },
                        session
                    );
                }
            }
            
            // Block other updates if any test list has status >= COMPLETED
            if (hasCompletedTest && test_request) {
                throw new BadRequestError(
                    "Không thể cập nhật thông tin khi có dịch vụ xét nghiệm đã hoàn thành"
                );
            }
              // Update other test request information if no test list is completed
            if (test_request && !hasCompletedTest) {
                const updateData: any = {};
                
                if (test_request.id_external_system !== undefined) {
                    updateData.external_system_code = test_request.id_external_system;
                }
                
                if (test_request.doctor_infor) {
                    // Merge with existing doctor_infor to avoid losing data
                    updateData.doctor_infor = {
                        ...existingTestRequest.doctor_infor,
                        ...test_request.doctor_infor
                    };
                }
                
                if (test_request.patient_infor) {
                    // Merge with existing patient_infor to avoid losing data
                    updateData.patient_infor = {
                        ...existingTestRequest.patient_infor,
                        ...test_request.patient_infor
                    };

                    const patientCode =
                        existingTestRequest.patient_infor?.patient_code;
                    if (patientCode) {
                        const patient = await this.patientRepository.findPatientByCode(
                            patientCode
                        );

                        if (!patient) {
                            throw new NotFoundError(
                                "Không tìm thấy hồ sơ bệnh nhân để cập nhật"
                            );
                        }

                        const patientUpdate = Object.fromEntries(
                            Object.entries({
                                patient_name:
                                    updateData.patient_infor.patient_name,
                                dob: updateData.patient_infor.dob,
                                gender: updateData.patient_infor.gender,
                                address: updateData.patient_infor.address,
                                phone: updateData.patient_infor.phone,
                                height: updateData.patient_infor.height,
                                weight: updateData.patient_infor.weight,
                                insurance_info:
                                    updateData.patient_infor.insurance_info,
                                updated_by: new Types.ObjectId(userId),
                            }).filter(([, value]) => value !== undefined)
                        );

                        await this.patientRepository.updateById(
                            patient._id.toString(),
                            patientUpdate,
                            session
                        );
                    }
                }
                
                if (test_request.priority !== undefined) {
                    updateData.priority = test_request.priority;
                }
                
                if (Object.keys(updateData).length > 0) {
                    updateData.updated_by = new Types.ObjectId(userId);
                    
                    await this.testRequestRepository.updateById(
                        testRequestId,
                        { $set: updateData },
                        session
                    );
                }
            }
            
            await session.commitTransaction();
            
        } catch (error) {
            await session.abortTransaction();
            throw error;
        } finally {
            session.endSession();
        }
    };

    cancelTestList = async (
        testRequestId: string, 
        testListId: string,
        userId: string,
        userName: string
    ) => {
        const session = await mongoose.startSession();
        session.startTransaction();

        try {
            // Find the test request
            const testRequest = await this.testRequestRepository.findById(testRequestId).lean();
            if (!testRequest) {
                throw new NotFoundError("Không tìm thấy chỉ định xét nghiệm");
            }

            // Find the test list index
            const testListIndex = testRequest.test_lists.findIndex(
                testList => testList.test_list.toString() === testListId
            );

            if (testListIndex === -1) {
                throw new NotFoundError(
                    "Không tìm thấy danh sách xét nghiệm trong chỉ định"
                );
            }

            const testList = testRequest.test_lists[testListIndex];

            if (testList.status === TestRequestTestListStatus.CANCELED) {
                throw new BadRequestError("Xét nghiệm đã được hủy trước đó");
            }

            if (testList.status >= TestRequestTestListStatus.SAMPLED) {
                throw new BadRequestError(
                    "Không thể hủy danh sách xét nghiệm đã được lấy mẫu"
                );
            }

            // Create log entry
            const logEntry = `[${new Date().toISOString()}] [${userName}] Hủy danh sách xét nghiệm`;

            // Update test list status to CANCELED
            const latestExecution = testList.test_execution?.at(-1);
            const updateResult =
                await this.testRequestRepository.updateTestListsConditionally(
                    testRequestId,
                    [
                        {
                            testListId,
                            sampleCode: latestExecution?.sample_code,
                            fromStatuses: [testList.status],
                            status: TestRequestTestListStatus.CANCELED,
                            log: logEntry,
                        },
                    ],
                    session
                );

            if (updateResult.matchedCount !== 1) {
                throw new ConflictError(
                    "Trạng thái danh sách xét nghiệm đã thay đổi, không thể hủy"
                );
            }

            await this.testRequestRepository.updateById(
                testRequestId,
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
