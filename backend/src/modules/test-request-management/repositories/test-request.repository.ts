import { FilterQuery, Query, Document, Types, ClientSession } from "mongoose";

import { BaseRepository } from "../../../repositories/base.repository";

import { TestRequestModel } from "../models/test-request.model";

import {
    ITestExecution,
    ITestRequest,
} from "../interfaces/test-request.interface";
import { ITestList } from "../../category-management/interfaces/test-list.interface";
import { ITestResult } from "../interfaces/test-result.interface";
import { IDevice } from "../../device-management/interfaces/device.interface";
import { TestRequestTestListStatus } from "../../../enums/test-request-test-list.enum";
import { SampleModel } from "../../sample-management/models/sample.model";
import { TestRequestStatus } from "../../../enums/test-request.enum";
import { escapeRegExp } from "../../../utils/util";

export type ConditionalTestListUpdate = {
    testListId: string;
    sampleCode?: string;
    fromStatuses?: number[];
    status?: number;
    log?: string;
    set?: Record<string, any>;
};

export class TestRequestRepository extends BaseRepository<ITestRequest> {
    constructor() {
        super(TestRequestModel);
    }

    override findAll(
        filter?: FilterQuery<ITestRequest>,
        sort?: Record<string, 1 | -1>,
        page?: number,
        limit?: number
    ) {
        return super.findAll(
            filter,
            // Default sort by priority, status and request date
            sort || {
                priority: -1,
                status: 1,
                request_date: 1,
            },
            page,
            limit
        );
        // .populate({
        //     path: "test_lists.test_execution.sample",
        //     select: "sample_type devices test_result",
        //     populate: ["sample_type", "devices", "test_result"],
        // });
    }

    findTestRequestByCode(testRequestCode: string) {
        return TestRequestModel.findOne({ test_request_code: testRequestCode });
    }

    findExtendedTestRequestById(testRequestId: string) {
        return super.findById(testRequestId).populate<{
            test_lists: Omit<ITestList, "test_execution"> &
                {
                    test_execution: Omit<ITestExecution, "sample"> &
                        {
                            sample: Omit<
                                ITestExecution,
                                "devices" | "test_result"
                            > & {
                                devices: IDevice[];
                                test_result: ITestResult;
                            };
                        }[];
                }[];
        }>({
            path: "test_lists.test_execution.sample",
            populate: ["devices", "test_result"],
        });
    }

    findTestRequestBySampleCode(sampleCode: string) {
        return TestRequestModel.findOne({
            "test_lists.test_execution.sample_code": sampleCode,
        });
    }

    existsByTestListId(testListId: string) {
        return TestRequestModel.exists({
            "test_lists.test_list": new Types.ObjectId(testListId),
        });
    }

    updateMultipleTestListStatus(
        testRequestId: string,
        updates: {
            index: number;
            status: number;
            log: string;
        }[],
        session?: ClientSession
    ) {
        // Tạo các object cập nhật
        const setUpdates: Record<string, any> = {};
        const pushUpdates: Record<string, any> = {};

        // Xây dựng các đường dẫn cập nhật cho từng test_list
        updates.forEach((update) => {
            setUpdates[`test_lists.${update.index}.status`] = update.status;
            pushUpdates[`test_lists.${update.index}.status_logs`] = update.log;
        });

        // Thực hiện một lần cập nhật duy nhất với cả $set và $push
        return TestRequestModel.findByIdAndUpdate(
            testRequestId,
            {
                $set: setUpdates,
                $push: pushUpdates,
            },
            { new: true, session }
        );
    }    

    updateTestListsConditionally(
        testRequestId: string,
        updates: ConditionalTestListUpdate[],
        session?: ClientSession
    ) {
        const operations = updates
            .map((update, index) => {
                const testListObjectId = new Types.ObjectId(update.testListId);
                const setUpdates: Record<string, any> = {};
                const pushUpdates: Record<string, any> = {};

                if (update.status !== undefined) {
                    setUpdates[`test_lists.$[tl${index}].status`] =
                        update.status;
                }

                Object.entries(update.set ?? {}).forEach(([field, value]) => {
                    setUpdates[`test_lists.$[tl${index}].${field}`] = value;
                });

                if (update.log) {
                    pushUpdates[`test_lists.$[tl${index}].status_logs`] =
                        update.log;
                }

                if (
                    Object.keys(setUpdates).length === 0 &&
                    Object.keys(pushUpdates).length === 0
                ) {
                    return null;
                }

                const statusExpression =
                    update.fromStatuses && update.fromStatuses.length > 0
                        ? { $in: ["$$tl.status", update.fromStatuses] }
                        : true;

                const latestSampleExpression = update.sampleCode
                    ? {
                          $eq: [
                              {
                                  $arrayElemAt: [
                                      "$$tl.test_execution.sample_code",
                                      -1,
                                  ],
                              },
                              update.sampleCode,
                          ],
                      }
                    : true;

                return {
                    updateOne: {
                        filter: {
                            _id: new Types.ObjectId(testRequestId),
                            $expr: {
                                $anyElementTrue: {
                                    $map: {
                                        input: "$test_lists",
                                        as: "tl",
                                        in: {
                                            $and: [
                                                {
                                                    $eq: [
                                                        "$$tl.test_list",
                                                        testListObjectId,
                                                    ],
                                                },
                                                statusExpression,
                                                latestSampleExpression,
                                            ],
                                        },
                                    },
                                },
                            },
                        },
                        update: {
                            ...(Object.keys(setUpdates).length > 0 && {
                                $set: setUpdates,
                            }),
                            ...(Object.keys(pushUpdates).length > 0 && {
                                $push: pushUpdates,
                            }),
                        },
                        arrayFilters: [
                            {
                                [`tl${index}.test_list`]: testListObjectId,
                                ...(update.fromStatuses &&
                                    update.fromStatuses.length > 0 && {
                                        [`tl${index}.status`]: {
                                            $in: update.fromStatuses,
                                        },
                                    }),
                            },
                        ],
                    },
                };
            })
            .filter((operation): operation is NonNullable<typeof operation> =>
                Boolean(operation)
            );

        if (operations.length === 0) {
            return Promise.resolve({ modifiedCount: 0, matchedCount: 0 });
        }

        return TestRequestModel.bulkWrite(operations, { session });
    }
    
    findSamplesByStatus(
        filters: {
            search?: string;
            priorities?: number[];
            sampleTypes?: string[];
            canceled?: boolean;
            startDate?: Date;
            endDate?: Date;
            patient_code?: string;
            sample_code?: string;
        } = {},
        sort: Record<string, 1 | -1> = {
            priority: -1,
            created_at: -1,
        },
        page?: number,
        limit?: number
    ) {
        // console.log("filters", filters);
        const escapedSearch = filters.search
            ? escapeRegExp(filters.search)
            : undefined;
        const escapedPatientCode = filters.patient_code
            ? escapeRegExp(filters.patient_code)
            : undefined;
        const escapedSampleCode = filters.sample_code
            ? escapeRegExp(filters.sample_code)
            : undefined;

        filters.canceled = filters.canceled ?? false; // Mặc định là false nếu không có giá trị

        return TestRequestModel.aggregate([
            // Lọc các test_request theo priority
            ...(filters.priorities?.length
                ? [
                      {
                          $match: {
                              priority: { $in: filters.priorities },
                          },
                      },
                  ]
                : []),

            // Lọc các test request theo includeCanceled
            ...(filters.canceled === false
                ? [{ $match: { "test_lists.status": { $lt: TestRequestTestListStatus.REJECTED } } }]
                : [{ $match: { "test_lists.status": { $gte: TestRequestTestListStatus.REJECTED } } }]),

            // Mở rộng mảng test_lists để xử lý từng phần tử
            { $unwind: "$test_lists" },

            // Lọc chỉ lấy các test_list theo includeCanceled
            ...(filters.canceled === false
                ? [{ $match: { "test_lists.status": { $lt: TestRequestTestListStatus.REJECTED } } }]
                : [{ $match: { "test_lists.status": { $gte: TestRequestTestListStatus.REJECTED } } }]),

            // Lấy test_execution cuối cùng của mỗi test_list
            {
                $addFields: {
                    lastTestExecution: {
                        $arrayElemAt: ["$test_lists.test_execution", -1],
                    },
                },
            },

            // Lookup đến collection Sample để lấy thông tin chi tiết của mẫu
            {
                $lookup: {
                    from: "samples",
                    localField: "lastTestExecution.sample",
                    foreignField: "_id",
                    as: "sampleDetail",
                },
            },

            // Mở rộng mảng sampleDetail (chỉ lấy phần tử đầu tiên vì chỉ có một kết quả)
            {
                $unwind: {
                    path: "$sampleDetail",
                    preserveNullAndEmptyArrays: true,
                },
            },

            // Lookup đến collection SampleType để lấy thông tin loại mẫu
            {
                $lookup: {
                    from: "sampletypes",
                    localField: "sampleDetail.sample_type",
                    foreignField: "_id",
                    as: "sampleTypeDetail",
                },
            },

            // Mở rộng mảng sampleTypeDetail
            {
                $unwind: {
                    path: "$sampleTypeDetail",
                    preserveNullAndEmptyArrays: true,
                },
            },            
            {                
                $group: {
                    _id: {
                        sampleId: "$sampleDetail._id",
                        testRequestId: "$_id"
                    },
                    sample_code: { $first: "$sampleDetail.sample_code" },
                    sample_id: { $first: "$sampleDetail._id" },
                    priority: { $first: "$priority" },
                    test_request_code: { $first: "$test_request_code" },
                    sample_type_id: { $first: "$sampleTypeDetail._id" },
                    sample_type_name: { $first: "$sampleTypeDetail.type_name" },
                    test_lists: { $push: { _id: "$test_lists.test_list", test_list_name: "$test_lists.test_list_name", status_logs: "$test_lists.status_logs", status: "$test_lists.status" } },
                    diagnosis: { $first: "$doctor_infor.diagnostic" },
                    test_request_id: { $first: "$_id" },
                    sample_date: { $first: "$sampleDetail.sample_date" },
                    created_at: { $first: "$sampleDetail.created_at" },
                    patient_infor: { $first: "$patient_infor" },
                    // Thu thập tất cả các giá trị near_appointment và far_appointment
                    all_near_appointments: { 
                        $push: {
                            $cond: [
                                { $ifNull: ["$test_lists.near_appointment", false] },
                                "$test_lists.near_appointment",
                                "$$REMOVE"
                            ]
                        }
                    },
                    all_far_appointments: { 
                        $push: {
                            $cond: [
                                { $ifNull: ["$test_lists.far_appointment", false] },
                                "$test_lists.far_appointment",
                                "$$REMOVE"
                            ]
                        }
                    }
                },
            },
            // Nhóm lại theo sample để chỉ lấy một kết quả cho mỗi mẫu
            {                
                $group: {
                    _id: "$_id.sampleId",
                    sample_code: { $first: "$sample_code" },
                    sample_id: { $first: "$sample_id" },
                    priority: { $first: "$priority" },
                    test_request_code: { $first: "$test_request_code" },
                    sample_type_id: { $first: "$sample_type_id" },
                    sample_type_name: { $first: "$sample_type_name" },
                    test_lists: { $first: "$test_lists" },
                    diagnosis: { $first: "$diagnosis" },
                    test_request_id: { $first: "$test_request_id" },
                    sample_date: { $first: "$sample_date" },
                    created_at: { $first: "$created_at" },
                    patient_infor: { $first: "$patient_infor" },
                    near_appointment: { $max: { $max: "$all_near_appointments" } },
                    far_appointment: { $max: { $max: "$all_far_appointments" } },
                },
            },
            // Lọc các test_request theo sample_type_id
            ...(filters.sampleTypes?.length
                ? [
                      {
                          $match: {
                              sample_type_id: {
                                  $in: filters.sampleTypes.map(
                                      (id) => new Types.ObjectId(id)
                                  ),
                              },
                          },
                      },
                  ]
                : []),

            // Search theo test_request_code nếu có
            ...(escapedSearch
                ? [
                      {
                          $match: {
                              $or: [
                                  {
                                      test_request_code: {
                                          $regex: escapedSearch,
                                          $options: "i",
                                      },
                                  },
                                  {
                                      sample_code: {
                                          $regex: escapedSearch,
                                          $options: "i",
                                      },
                                  },
                                  {
                                      "patient_infor.patient_name": {
                                          $regex: escapedSearch,
                                          $options: "i",
                                      },
                                  },
                              ],
                          },
                      },
                  ]
                : []),
                
            // Lọc theo patient_code nếu có
            ...(escapedPatientCode
                ? [
                      {
                          $match: {
                              "patient_infor.patient_code": {
                                  $regex: escapedPatientCode,
                                  $options: "i",
                              },
                          },
                      },
                  ]
                : []),
                
            // Lọc theo sample_code cụ thể nếu có
            ...(escapedSampleCode
                ? [
                      {
                          $match: {
                              sample_code: {
                                  $regex: escapedSampleCode,
                                  $options: "i",
                              },
                          },
                      },
                  ]
                : []),            // Lọc theo created_at nếu có
            ...(filters.startDate || filters.endDate
                ? [
                      {
                          $match: {
                              ...(filters.startDate && {
                                  created_at: {
                                      $gte: filters.startDate,
                                  },
                              }),
                              ...(filters.endDate && {
                                  created_at: {
                                      $lte: filters.endDate,
                                  },
                              }),
                          },
                      },
                  ]
                : []),
            {
                $facet: {
                    metadata: [{ $count: "total" }],
                    data:
                        page && limit
                            ? [
                                  { $sort: sort },
                                  { $skip: (page - 1) * limit },
                                  { $limit: limit },
                              ]
                            : [{ $sort: sort }],
                },
            },
        ]);
    }

    getTestRequestFullDetails(id: string, onlyTestResult: boolean = false) {
        return TestRequestModel.aggregate([
            // Khớp với test request cụ thể
            { $match: { _id: new Types.ObjectId(id) } },

            // Sử dụng $facet để thực hiện nhiều pipeline song song
            {
                $facet: {
                    // Pipeline 1: Lấy thông tin cơ bản của test request
                    test_request: [
                        {
                            $project: {
                                _id: 1,
                                external_system_code: 1,
                                test_request_code: 1,
                                request_date: 1,
                                priority: 1,
                                doctor_infor: 1,
                                patient_infor: 1,
                                status_logs: 1,
                                status: 1,
                            },
                        },
                    ],

                    // Pipeline 2: Lấy danh sách mẫu đã được ghi nhận (có sample_date)
                    ...(!onlyTestResult
                        ? {
                              sample_collection: [
                                  // Tách mỗi test_list thành một document riêng
                                  { $unwind: "$test_lists" },

                                  // Tách mỗi test_execution thành một document riêng
                                  { $unwind: "$test_lists.test_execution" },

                                  // Lookup để lấy thông tin mẫu
                                  {
                                      $lookup: {
                                          from: "samples",
                                          let: {
                                              sampleId:
                                                  "$test_lists.test_execution.sample",
                                          },
                                          pipeline: [
                                              {
                                                  $match: {
                                                      $expr: {
                                                          $and: [
                                                              {
                                                                  $eq: [
                                                                      "$_id",
                                                                      "$$sampleId",
                                                                  ],
                                                              },
                                                              {
                                                                  $ne: [
                                                                      "$sample_date",
                                                                      null,
                                                                  ],
                                                              },
                                                              {
                                                                  $ne: [
                                                                      {
                                                                          $type: "$sample_date",
                                                                      },
                                                                      "missing",
                                                                  ],
                                                              },
                                                          ],
                                                      },
                                                  },
                                              },
                                          ],
                                          as: "sampleDetail",
                                      },
                                  },

                                  // Chỉ giữ lại các document có mẫu đã được ghi nhận
                                  {
                                      $match: {
                                          "sampleDetail.0": { $exists: true },
                                      },
                                  },

                                  // Mở rộng mảng sampleDetail
                                  { $unwind: "$sampleDetail" },

                                  // Lookup để lấy thông tin về loại mẫu
                                  {
                                      $lookup: {
                                          from: "sampletypes",
                                          localField:
                                              "sampleDetail.sample_type",
                                          foreignField: "_id",
                                          as: "sampleTypeDetail",
                                      },
                                  },

                                  // Mở rộng mảng sampleTypeDetail nếu có
                                  {
                                      $unwind: {
                                          path: "$sampleTypeDetail",
                                          preserveNullAndEmptyArrays: true,
                                      },
                                  },

                                  // Lưu test_list_name vào một biến để sử dụng trong group
                                  {
                                      $addFields: {
                                          test_list_info: {
                                              name: "$test_lists.test_list_name",
                                              logs: "$test_lists.status_logs",
                                          },
                                      },
                                  },

                                  // Nhóm theo sample_code để loại bỏ trùng lặp
                                  {
                                      $group: {
                                          _id: "$sampleDetail.sample_code",
                                          sample_code: {
                                              $first: "$sampleDetail.sample_code",
                                          },
                                          sample_type: {
                                              $first: "$sampleTypeDetail.type_name",
                                          },
                                          sample_date: {
                                              $first: "$sampleDetail.sample_date",
                                          },
                                          test_lists: {
                                              $addToSet: "$test_list_info",
                                          },
                                      },
                                  },

                                  // Định dạng kết quả trả về
                                  {
                                      $project: {
                                          _id: 0,
                                          sample_code: 1,
                                          sample_type: 1,
                                          sample_date: 1,
                                          test_list_name: {
                                              $arrayElemAt: [
                                                  "$test_lists.name",
                                                  0,
                                              ],
                                          }, // Lấy test_list_name đầu tiên
                                          all_test_lists: "$test_lists.name", // Lưu tất cả test_list_name liên quan
                                          status_logs: {
                                              $arrayElemAt: [
                                                  "$test_lists.logs",
                                                  0,
                                              ],
                                          }, // Lấy status_logs của test_list đầu tiên
                                      },
                                  },
                              ],
                          }
                        : {}),

                    // Pipeline 3: Lấy danh sách mẫu đã được phân tích (có devices)
                    ...(!onlyTestResult
                        ? {
                              sample_analysis: [
                                  // Tách mỗi test_list thành một document riêng
                                  { $unwind: "$test_lists" },

                                  // Tách mỗi test_execution thành một document riêng
                                  { $unwind: "$test_lists.test_execution" },

                                  // Lookup để lấy thông tin mẫu có devices
                                  {
                                      $lookup: {
                                          from: "samples",
                                          let: {
                                              sampleId:
                                                  "$test_lists.test_execution.sample",
                                          },
                                          pipeline: [
                                              {
                                                  $match: {
                                                      $expr: {
                                                          $and: [
                                                              {
                                                                  $eq: [
                                                                      "$_id",
                                                                      "$$sampleId",
                                                                  ],
                                                              },
                                                              {
                                                                  $gt: [
                                                                      {
                                                                          $size: "$devices",
                                                                      },
                                                                      0,
                                                                  ],
                                                              },
                                                          ],
                                                      },
                                                  },
                                              },
                                          ],
                                          as: "sampleDetail",
                                      },
                                  },

                                  // Chỉ giữ lại các document có mẫu đã được phân tích
                                  {
                                      $match: {
                                          "sampleDetail.0": { $exists: true },
                                      },
                                  },

                                  // Mở rộng mảng sampleDetail
                                  { $unwind: "$sampleDetail" },

                                  // Lookup để lấy thông tin về loại mẫu
                                  {
                                      $lookup: {
                                          from: "sampletypes",
                                          localField:
                                              "sampleDetail.sample_type",
                                          foreignField: "_id",
                                          as: "sampleTypeDetail",
                                      },
                                  },

                                  // Mở rộng mảng sampleTypeDetail nếu có
                                  {
                                      $unwind: {
                                          path: "$sampleTypeDetail",
                                          preserveNullAndEmptyArrays: true,
                                      },
                                  },

                                  // Lookup để lấy thông tin về thiết bị
                                  {
                                      $lookup: {
                                          from: "devices",
                                          localField: "sampleDetail.devices",
                                          foreignField: "_id",
                                          as: "deviceDetails",
                                      },
                                  },

                                  // Lưu test_list_name vào một biến để sử dụng trong group
                                  {
                                      $addFields: {
                                          test_list_info: {
                                              name: "$test_lists.test_list_name",
                                              logs: "$test_lists.status_logs",
                                          },
                                          device_codes:
                                              "$deviceDetails.device_code",
                                      },
                                  },

                                  // Nhóm theo sample_code để loại bỏ trùng lặp
                                  {
                                      $group: {
                                          _id: "$sampleDetail.sample_code",
                                          sample_code: {
                                              $first: "$sampleDetail.sample_code",
                                          },
                                          sample_type: {
                                              $first: "$sampleTypeDetail.type_name",
                                          },
                                          sample_date: {
                                              $first: "$sampleDetail.sample_date",
                                          },
                                          test_lists: {
                                              $addToSet: "$test_list_info",
                                          },
                                          device_codes: {
                                              $first: "$device_codes",
                                          }, // Đảm bảo mảng device_codes được gộp đúng
                                      },
                                  },

                                  // Định dạng kết quả trả về
                                  {
                                      $project: {
                                          _id: 0,
                                          sample_code: 1,
                                          sample_type: 1,
                                          sample_date: 1,
                                          test_list_name: {
                                              $arrayElemAt: [
                                                  "$test_lists.name",
                                                  0,
                                              ],
                                          }, // Lấy test_list_name đầu tiên
                                          all_test_lists: "$test_lists.name", // Lưu tất cả test_list_name liên quan
                                          status_logs: {
                                              $arrayElemAt: [
                                                  "$test_lists.logs",
                                                  0,
                                              ],
                                          }, // Lấy status_logs của test_list đầu tiên
                                          device_codes: 1,
                                      },
                                  },
                              ],
                          }
                        : {}),

                    // Pipeline 4: Lấy kết quả xét nghiệm
                    test_results: [
                        // Tách mỗi test_list thành một document riêng
                        { $unwind: "$test_lists" },

                        // Lookup để lấy thông tin chi tiết của test_list
                        {
                            $lookup: {
                                from: "testlists",
                                localField: "test_lists.test_list",
                                foreignField: "_id",
                                as: "testListDetail",
                            },
                        },

                        // Mở rộng mảng testListDetail
                        { $unwind: "$testListDetail" },

                        // Thêm trường lastExecution để lấy phần tử cuối cùng của test_execution
                        {
                            $addFields: {
                                lastExecution: {
                                    $cond: {
                                        if: {
                                            $gt: [
                                                {
                                                    $size: "$test_lists.test_execution",
                                                },
                                                0,
                                            ],
                                        },
                                        then: {
                                            $arrayElemAt: [
                                                "$test_lists.test_execution",
                                                -1,
                                            ],
                                        },
                                        else: null,
                                    },
                                },
                            },
                        },

                        // Chỉ giữ lại các document có test_execution
                        { $match: { lastExecution: { $ne: null } } },

                        // Tạo các trường tạm để sử dụng sau này
                        {
                            $addFields: {
                                currentTestListName:
                                    "$test_lists.test_list_name",
                                currentSampleCode: "$lastExecution.sample_code",
                                currentStatusLogs: "$test_lists.status_logs",
                            },
                        },

                        // Lookup để lấy thông tin về Sample
                        {
                            $lookup: {
                                from: "samples",
                                let: { sampleCode: "$currentSampleCode" },
                                pipeline: [
                                    {
                                        $match: {
                                            $expr: {
                                                $eq: [
                                                    "$sample_code",
                                                    "$$sampleCode",
                                                ],
                                            },
                                        },
                                    },
                                ],
                                as: "sampleInfo",
                            },
                        },

                        // Mở rộng mảng sampleInfo nếu có
                        {
                            $unwind: {
                                path: "$sampleInfo",
                                preserveNullAndEmptyArrays: true,
                            },
                        },

                        // Lookup để lấy thông tin về sample_type
                        {
                            $lookup: {
                                from: "sampletypes",
                                localField: "sampleInfo.sample_type",
                                foreignField: "_id",
                                as: "sampleTypeDetail",
                            },
                        },

                        // Mở rộng mảng sampleTypeDetail nếu có
                        {
                            $unwind: {
                                path: "$sampleTypeDetail",
                                preserveNullAndEmptyArrays: true,
                            },
                        },

                        // Lookup để lấy test_result dựa trên sample_code
                        {
                            $lookup: {
                                from: "testresults",
                                let: { sampleCode: "$currentSampleCode" },
                                pipeline: [
                                    {
                                        $match: {
                                            $expr: {
                                                $eq: [
                                                    "$sample_code",
                                                    "$$sampleCode",
                                                ],
                                            },
                                        },
                                    },
                                ],
                                as: "testResultInfo",
                            },
                        },

                        // Mở rộng mảng testResultInfo nếu có
                        {
                            $unwind: {
                                path: "$testResultInfo",
                                preserveNullAndEmptyArrays: true,
                            },
                        },

                        // Lưu các thông tin chung về test_result và sample
                        {
                            $addFields: {
                                commonInfo: {
                                    test_list_name: "$currentTestListName",
                                    sample_code: "$currentSampleCode",
                                    sample_type: "$sampleTypeDetail.type_name",
                                    test_result_id: "$testResultInfo._id",
                                    status_logs: "$currentStatusLogs",
                                    created_at: "$testResultInfo.created_at",
                                    updated_at: "$testResultInfo.updated_at",
                                },
                                // Giữ lại đối tượng result_value đầy đủ để sử dụng sau này
                                resultValues: "$testResultInfo.result_value",
                            },
                        },                        // Tách mảng test_indices để xử lý từng test_index
                        { $unwind: "$testListDetail.test_indices" },

                        // Bước mới: Tìm kết quả phù hợp cho chỉ số này (nếu có)
                        {
                            $addFields: {
                                testIndexDetail: "$testListDetail.test_indices",
                                matchedResult: {
                                    $cond: {
                                        if: {
                                            $eq: [
                                                { $type: "$resultValues" },
                                                "array",
                                            ],
                                        },
                                        then: {
                                            $arrayElemAt: [
                                                {
                                                    $filter: {
                                                        input: "$resultValues",
                                                        as: "rv",
                                                        cond: {
                                                            $eq: [
                                                                "$$rv.lis_lab_indicator_id",
                                                                "$testListDetail.test_indices.test_index_code",
                                                            ],
                                                        },
                                                    },
                                                },
                                                0,
                                            ],
                                        },
                                        else: null,
                                    },
                                },
                            },
                        },

                        // Lookup để lấy thông tin người nhập
                        {
                            $lookup: {
                                from: "users",
                                let: { 
                                    enteredBy: {
                                        $cond: {
                                            if: { $ne: ["$matchedResult.entered_by", null] },
                                            then: "$matchedResult.entered_by",
                                            else: null
                                        }
                                    }
                                },
                                pipeline: [
                                    {
                                        $match: {
                                            $expr: {
                                                $and: [
                                                    { $ne: ["$$enteredBy", null] },
                                                    { $eq: ["$_id", "$$enteredBy"] }
                                                ]
                                            }
                                        }
                                    }
                                ],
                                as: "entered_user"
                            }
                        },
                        
                        // Lookup để lấy thông tin người duyệt
                        {
                            $lookup: {
                                from: "users",
                                let: {
                                    reviewedBy: {
                                        $cond: {
                                            if: { $ne: ["$matchedResult.reviewed_by", null] },
                                            then: "$matchedResult.reviewed_by",
                                            else: null
                                        }
                                    }
                                },
                                pipeline: [
                                    {
                                        $match: {
                                            $expr: {
                                                $and: [
                                                    { $ne: ["$$reviewedBy", null] },
                                                    { $eq: ["$_id", "$$reviewedBy"] }
                                                ]
                                            }
                                        }
                                    }
                                ],
                                as: "reviewed_user"
                            }
                        },                        // Tạo cấu trúc kết quả
                        {
                            $project: {
                                _id: 0,
                                commonInfo: 1,
                                resultDetail: {
                                    lis_lab_indicator_id:
                                        "$testIndexDetail.test_index_code",
                                    lab_indicator_value: {
                                        $cond: {
                                            if: {
                                                $ne: ["$matchedResult", null],
                                            },
                                            then: "$matchedResult.lab_indicator_value",
                                            else: null,
                                        },
                                    },                                    
                                    ranges: "$testIndexDetail.ranges",
                                    unit: "$testIndexDetail.unit",
                                    order: "$testIndexDetail.order",
                                    range_age: "$testIndexDetail.range_age",
                                    entered_by: {
                                        $cond: {
                                            if: { $gt: [{ $size: "$entered_user" }, 0] },
                                            then: {
                                                _id: { $arrayElemAt: ["$entered_user._id", 0] },
                                                username: { $arrayElemAt: ["$entered_user.username", 0] }
                                            },
                                            else: null
                                        }
                                    },
                                    entered_at: "$matchedResult.entered_at",
                                    reviewed_by: {
                                        $cond: {
                                            if: { $gt: [{ $size: "$reviewed_user" }, 0] },
                                            then: {
                                                _id: { $arrayElemAt: ["$reviewed_user._id", 0] },
                                                username: { $arrayElemAt: ["$reviewed_user.username", 0] }
                                            },
                                            else: null
                                        }
                                    },
                                    reviewed_at: "$matchedResult.reviewed_at",
                                },
                            },
                        },

                        // Tạo key duy nhất để xử lý trùng lặp
                        {
                            $addFields: {
                                unique_key: {
                                    $concat: [
                                        "$commonInfo.test_list_name",
                                        "_",
                                        "$resultDetail.lis_lab_indicator_id",
                                    ],
                                },
                            },
                        },

                        // Nhóm theo key duy nhất để loại bỏ trùng lặp
                        {
                            $group: {
                                _id: "$unique_key",
                                commonInfo: { $first: "$commonInfo" },
                                resultDetail: { $first: "$resultDetail" },
                            },
                        },

                        // Nhóm lại theo test_list_name để tạo danh sách kết quả
                        {
                            $group: {
                                _id: "$commonInfo.test_list_name",
                                test_list_name: {
                                    $first: "$commonInfo.test_list_name",
                                },
                                sample_code: {
                                    $first: "$commonInfo.sample_code",
                                },
                                sample_type: {
                                    $first: "$commonInfo.sample_type",
                                },
                                test_result_id: {
                                    $first: "$commonInfo.test_result_id",
                                },
                                status_logs: {
                                    $first: "$commonInfo.status_logs",
                                },
                                created_at: {
                                    $first: "$commonInfo.created_at",
                                },
                                updated_at: {
                                    $first: "$commonInfo.updated_at",
                                },                                results: {
                                    $push: {
                                        lis_lab_indicator_id:
                                            "$resultDetail.lis_lab_indicator_id",
                                        lab_indicator_value:
                                            "$resultDetail.lab_indicator_value",
                                        ranges:
                                            "$resultDetail.ranges",
                                        unit: "$resultDetail.unit",
                                        order: "$resultDetail.order",
                                        range_age:
                                            "$resultDetail.range_age",
                                        created_at: "$resultDetail.created_at",
                                        entered_by: "$resultDetail.entered_by",
                                        entered_at: "$resultDetail.entered_at",
                                        reviewed_by: "$resultDetail.reviewed_by",
                                        reviewed_at: "$resultDetail.reviewed_at",
                                    },
                                },
                            },
                        },

                        // Định dạng kết quả cuối cùng
                        {
                            $project: {
                                _id: 0,
                                test_list_name: 1,
                                sample_code: 1,
                                sample_type: 1,
                                test_result_id: 1,
                                status_logs: 1,
                                created_at: 1,
                                updated_at: 1,
                                results: 1,
                            },
                        },
                    ],
                },
            },

            // Xử lý kết quả từ $facet để tạo cấu trúc cuối cùng
            {
                $project: {
                    test_request: { $arrayElemAt: ["$test_request", 0] },
                    sample_collection: "$sample_collection",
                    sample_analysis: "$sample_analysis",
                    test_results: "$test_results",
                },
            },
        ]);
    }

    findAllTestResultWithTestRequest = (
        filters: {
            search?: string;
            priorities?: number[];
            sampleTypes?: string[];
            startDate?: Date;
            endDate?: Date;
        } = {},
        sort: Record<string, 1 | -1> = { sample_date: -1, priority: 1 },
        page?: number,
        limit?: number
    ) => {
        const escapedSearch = filters.search
            ? escapeRegExp(filters.search)
            : undefined;

        return TestRequestModel.aggregate([
            // Lọc các test_request có status lớn hơn SAMPLED
            {
                $match: {
                    "test_lists.status": {
                        $gte: TestRequestTestListStatus.SAMPLED,
                    },
                },
            },

            // Lọc theo priority nếu có
            ...(filters.priorities?.length
                ? [
                      {
                          $match: {
                              priority: { $in: filters.priorities },
                          },
                      },
                  ]
                : []),

            // Tách mỗi test_list thành một document riêng
            { $unwind: "$test_lists" },

            // Lọc chỉ lấy các test_list có status lớn hơn SAMPLED
            {
                $match: {
                    "test_lists.status": {
                        $gte: TestRequestTestListStatus.SAMPLED,
                    },
                },
            },

            // Thêm trường lastExecution để lấy phần tử cuối cùng của test_execution
            {
                $addFields: {
                    lastExecution: {
                        $cond: {
                            if: {
                                $gt: [
                                    { $size: "$test_lists.test_execution" },
                                    0,
                                ],
                            },
                            then: {
                                $arrayElemAt: [
                                    "$test_lists.test_execution",
                                    -1,
                                ],
                            },
                            else: null,
                        },
                    },
                },
            },

            // Chỉ giữ lại các document có test_execution
            { $match: { lastExecution: { $ne: null } } },

            // Search theo mã chỉ định hoặc mã mẫu nếu có
            ...(escapedSearch
                ? [
                      {
                          $match: {
                              $or: [
                                  {
                                      test_request_code: {
                                          $regex: escapedSearch,
                                          $options: "i",
                                      },
                                  },
                                  {
                                      "lastExecution.sample_code": {
                                          $regex: escapedSearch,
                                          $options: "i",
                                      },
                                  },
                              ],
                          },
                      },
                  ]
                : []),

            // Lookup để lấy thông tin sample
            {
                $lookup: {
                    from: "samples",
                    let: { sampleId: "$lastExecution.sample" },
                    pipeline: [
                        { $match: { $expr: { $eq: ["$_id", "$$sampleId"] } } },
                    ],
                    as: "sampleInfo",
                },
            },

            // Mở rộng mảng sampleInfo
            {
                $unwind: {
                    path: "$sampleInfo",
                    preserveNullAndEmptyArrays: true,
                },
            },

            // Lookup để lấy thông tin sample_type
            {
                $lookup: {
                    from: "sampletypes",
                    localField: "sampleInfo.sample_type",
                    foreignField: "_id",
                    as: "sampleTypeInfo",
                },
            },

            // Mở rộng mảng sampleTypeInfo nếu có
            {
                $unwind: {
                    path: "$sampleTypeInfo",
                    preserveNullAndEmptyArrays: true,
                },
            },

            // Lọc theo sample_type nếu có
            ...(filters.sampleTypes?.length
                ? [
                      {
                          $match: {
                              "sampleTypeInfo._id": {
                                  $in: filters.sampleTypes.map(
                                      (id) => new Types.ObjectId(id)
                                  ),
                              },
                          },
                      },
                  ]
                : []),

            // Lọc theo sample_date nếu có
            ...(filters.startDate || filters.endDate
                ? [
                      {
                          $match: {
                              ...(filters.startDate && {
                                  "sampleInfo.sample_date": {
                                      $gte: filters.startDate,
                                  },
                              }),
                              ...(filters.endDate && {
                                  "sampleInfo.sample_date": {
                                      $lte: filters.endDate,
                                  },
                              }),
                          },
                      },
                  ]
                : []),

            // Định dạng kết quả ban đầu
            {
                $project: {
                    test_request_id: "$_id",
                    sample_id: "$lastExecution.sample",
                    test_request_code: 1,
                    status_logs: "$test_lists.status_logs",
                    sample_code: "$lastExecution.sample_code",
                    sample_type_id: "$sampleTypeInfo._id",
                    sample_type: "$sampleTypeInfo.type_name",
                    sample_date: "$sampleInfo.sample_date",
                    priority: 1,
                },
            },

            // Nhóm theo sample_code để đảm bảo duy nhất, giữ lại document đầu tiên
            {
                $group: {
                    _id: "$sample_code",
                    test_request_id: { $first: "$test_request_id" },
                    sample_id: { $first: "$sample_id" },
                    test_request_code: { $first: "$test_request_code" },
                    status_logs: { $first: "$status_logs" },
                    sample_code: { $first: "$sample_code" },
                    sample_type_id: { $first: "$sample_type_id" },
                    sample_type: { $first: "$sample_type" },
                    sample_date: { $first: "$sample_date" },
                    priority: { $first: "$priority" },
                },
            },

            // Thêm facet cho pagination
            {
                $facet: {
                    metadata: [{ $count: "total" }],
                    data:
                        page && limit
                            ? [
                                  { $sort: sort },
                                  { $skip: (page - 1) * limit },
                                  { $limit: limit },
                              ]
                            : [{ $sort: sort }],
                },
            },
        ]);
    };    
    
    getTestRequestDetailsWithSample(sampleCode: string) {
        return TestRequestModel.aggregate([
            // Khớp với test request chứa sample_code
            { 
                $match: { 
                    "test_lists.test_execution.sample_code": sampleCode 
                } 
            },

            // Sử dụng $facet để thực hiện nhiều pipeline song song
            {
                $facet: {
                    // Pipeline 1: Lấy thông tin cơ bản của test request
                    test_request: [
                        // Tách mỗi test_list thành một document riêng
                        { $unwind: "$test_lists" },

                        // Lọc theo sample_code
                        {
                            $match: {
                                "test_lists.test_execution.sample_code": sampleCode,
                            },
                        },

                        // Lookup để lấy thông tin chi tiết của test_list
                        {
                            $lookup: {
                                from: "testlists",
                                localField: "test_lists.test_list",
                                foreignField: "_id",
                                as: "testListDetail",
                            },
                        },

                        // Mở rộng mảng testListDetail
                        { $unwind: "$testListDetail" },

                        // Tạo một bản sao của test_list_name để sử dụng trong nhóm
                        {
                            $addFields: {
                                currentSampleId:
                                    "$test_lists.test_execution.sample",
                                currentSampleCode:
                                    "$test_lists.test_execution.sample_code",
                            },
                        },

                        // Lookup để lấy thông tin sample theo sample_id
                        {
                            $lookup: {
                                from: "samples",
                                localField: "currentSampleId",
                                foreignField: "_id",
                                as: "sampleInfo",
                            },
                        },

                        // Mở rộng mảng sampleInfo
                        {
                            $unwind: {
                                path: "$sampleInfo",
                                preserveNullAndEmptyArrays: true,
                            },
                        },

                        {
                            $project: {
                                _id: 1,
                                external_system_code: 1,
                                test_request_code: 1,
                                request_date: 1,
                                priority: 1,
                                doctor_infor: 1,
                                patient_infor: 1,
                                status_logs: 1,
                                status: 1,
                                sample_code: { $first: "$currentSampleCode" },
                                sample_id: { $first: "$currentSampleId" },
                                sample_type_id: "$sampleInfo.sample_type",
                            },
                        },
                    ],                    
                    // Pipeline 2: Lấy kết quả xét nghiệm
                    test_results: [
                        // Tách mỗi test_list thành một document riêng
                        { $unwind: "$test_lists" },

                        // Lọc theo sample_code
                        {
                            $match: {
                                "test_lists.test_execution.sample_code": sampleCode,
                            },
                        },

                        // Lookup để lấy thông tin chi tiết của test_list
                        {
                            $lookup: {
                                from: "testlists",
                                localField: "test_lists.test_list",
                                foreignField: "_id",
                                as: "testListDetail",
                            },
                        },

                        // Mở rộng mảng testListDetail
                        { $unwind: "$testListDetail" },

                        // Tạo một bản sao của test_list_name và các thông tin khác để sử dụng trong nhóm
                        {
                            $addFields: {
                                currentTestListName: "$test_lists.test_list_name",
                                currentNearAppointment: "$test_lists.near_appointment",
                                currentFarAppointment: "$test_lists.far_appointment",
                                currentStatusLogs: "$test_lists.status_logs",
                                currentStatus: "$test_lists.status",
                                currentSampleCode: sampleCode,
                            },
                        },
                        
                        // Lookup để lấy test_result dựa trên sample_code
                        {
                            $lookup: {
                                from: "testresults",
                                let: { sampleCode: "$currentSampleCode" },
                                pipeline: [
                                    {
                                        $match: {
                                            $expr: {
                                                $eq: ["$sample_code", "$$sampleCode"],
                                            },
                                        },
                                    },
                                ],
                                as: "testResultInfo",
                            },
                        },

                        // Mở rộng mảng testResultInfo nếu có
                        {
                            $unwind: {
                                path: "$testResultInfo",
                                preserveNullAndEmptyArrays: true,
                            },
                        },

                        // Lưu các thông tin chung về test_result
                        {
                            $addFields: {
                                commonInfo: {
                                    test_list_name: "$currentTestListName",
                                    near_appointment: "$currentNearAppointment",
                                    far_appointment: "$currentFarAppointment",
                                    status_logs: "$currentStatusLogs",
                                    status: "$currentStatus",
                                    test_result_id: "$testResultInfo._id",
                                    created_at: "$testResultInfo.created_at",
                                    updated_at: "$testResultInfo.updated_at",
                                },
                                // Giữ lại đối tượng result_value và device_value đầy đủ để sử dụng sau này
                                resultValues: "$testResultInfo.result_value",
                                deviceValues: "$testResultInfo.device_value",
                            },
                        },

                        // Tách mảng test_indices để xử lý từng test_index
                        { $unwind: "$testListDetail.test_indices" },

                        // Tìm kết quả phù hợp cho chỉ số này (nếu có)
                        {
                            $addFields: {
                                testIndexDetail: "$testListDetail.test_indices",
                                matchedResult: {
                                    $cond: {
                                        if: { $eq: [{ $type: "$resultValues" }, "array"] },
                                        then: {
                                            $arrayElemAt: [
                                                {
                                                    $filter: {
                                                        input: "$resultValues",
                                                        as: "rv",
                                                        cond: {
                                                            $eq: [
                                                                "$$rv.lis_lab_indicator_id",
                                                                "$testListDetail.test_indices.test_index_code",
                                                            ],
                                                        },
                                                    },
                                                },
                                                0,
                                            ],
                                        },
                                        else: null,
                                    },
                                },
                                matchedDeviceValue: {
                                    $cond: {
                                        if: { $eq: [{ $type: "$deviceValues" }, "array"] },
                                        then: {
                                            $arrayElemAt: [
                                                {
                                                    $filter: {
                                                        input: "$deviceValues",
                                                        as: "dv",
                                                        cond: {
                                                            $eq: [
                                                                "$$dv.lis_lab_indicator_id",
                                                                "$testListDetail.test_indices.test_index_code",
                                                            ],
                                                        },
                                                    },
                                                },
                                                0,
                                            ],
                                        },
                                        else: null,
                                    },
                                },
                            },
                        },
                        
                        // Lookup để lấy thông tin người nhập
                        {
                            $lookup: {
                                from: "users",
                                let: { 
                                    enteredBy: {
                                        $cond: {
                                            if: { $ne: ["$matchedResult.entered_by", null] },
                                            then: "$matchedResult.entered_by",
                                            else: null
                                        }
                                    }
                                },
                                pipeline: [
                                    {
                                        $match: {
                                            $expr: {
                                                $and: [
                                                    { $ne: ["$$enteredBy", null] },
                                                    { $eq: ["$_id", "$$enteredBy"] }
                                                ]
                                            }
                                        }
                                    }
                                ],
                                as: "entered_user"
                            }
                        },
                        
                        // Lookup để lấy thông tin người duyệt
                        {
                            $lookup: {
                                from: "users",
                                let: {
                                    reviewedBy: {
                                        $cond: {
                                            if: { $ne: ["$matchedResult.reviewed_by", null] },
                                            then: "$matchedResult.reviewed_by",
                                            else: null
                                        }
                                    }
                                },
                                pipeline: [
                                    {
                                        $match: {
                                            $expr: {
                                                $and: [
                                                    { $ne: ["$$reviewedBy", null] },
                                                    { $eq: ["$_id", "$$reviewedBy"] }
                                                ]
                                            }
                                        }
                                    }
                                ],
                                as: "reviewed_user"
                            }
                        },
                         // Tạo cấu trúc kết quả
                        {
                            $project: {
                                _id: 0,
                                commonInfo: 1,
                                resultDetail: {
                                    lis_lab_indicator_id: "$testIndexDetail.test_index_code",
                                    lab_indicator_value: {
                                        $cond: {
                                            if: {
                                                $and: [
                                                    { $ne: ["$matchedResult", null] },
                                                    { $ne: ["$matchedResult.lab_indicator_value", ""] },
                                                    { $ne: [{ $type: "$matchedResult.lab_indicator_value" }, "missing"] },
                                                    { $ne: ["$matchedResult.lab_indicator_value", undefined] }
                                                ]
                                            },
                                            then: "$matchedResult.lab_indicator_value",
                                            else: null,
                                        },
                                    },
                                    device_lab_indicator_value: {
                                        $cond: {
                                            if: {
                                                $and: [
                                                    { $ne: ["$matchedDeviceValue", null] },
                                                    { $ne: ["$matchedDeviceValue.lab_indicator_value", ""] },
                                                    { $ne: [{ $type: "$matchedDeviceValue.lab_indicator_value" }, "missing"] },
                                                    { $ne: ["$matchedDeviceValue.lab_indicator_value", undefined] }
                                                ]
                                            },
                                            then: "$matchedDeviceValue.lab_indicator_value",
                                            else: null,
                                        },
                                    },
                                    ranges: "$testIndexDetail.ranges",
                                    unit: "$testIndexDetail.unit",
                                    order: "$testIndexDetail.order",
                                    range_age: "$testIndexDetail.range_age",
                                    status: "$matchedResult.status",
                                    entered_by: {
                                        $cond: {
                                            if: { $gt: [{ $size: "$entered_user" }, 0] },
                                            then: {
                                                _id: { $arrayElemAt: ["$entered_user._id", 0] },
                                                username: { $arrayElemAt: ["$entered_user.username", 0] }
                                            },
                                            else: null
                                        }
                                    },
                                    entered_at: "$matchedResult.entered_at",
                                    reviewed_by: {
                                        $cond: {
                                            if: { $gt: [{ $size: "$reviewed_user" }, 0] },
                                            then: {
                                                _id: { $arrayElemAt: ["$reviewed_user._id", 0] },
                                                username: { $arrayElemAt: ["$reviewed_user.username", 0] }
                                            },
                                            else: null
                                        }
                                    },
                                    reviewed_at: "$matchedResult.reviewed_at",
                                },
                            },
                        },
                        
                        // Tạo key duy nhất để xử lý trùng lặp
                        {
                            $addFields: {
                                unique_key: {
                                    $concat: [
                                        "$commonInfo.test_list_name",
                                        "_",
                                        "$resultDetail.lis_lab_indicator_id",
                                    ],
                                },
                            },
                        },
                        
                        // Nhóm theo key duy nhất để loại bỏ trùng lặp
                        {
                            $group: {
                                _id: "$unique_key",
                                commonInfo: { $first: "$commonInfo" },
                                resultDetail: { $first: "$resultDetail" },
                            },
                        },
                        
                        // Nhóm lại theo test_list_name
                        {
                            $group: {
                                _id: "$commonInfo.test_list_name",
                                test_list_name: { $first: "$commonInfo.test_list_name" },
                                test_result_id: { $first: "$commonInfo.test_result_id" },
                                near_appointment: { $first: "$commonInfo.near_appointment" },
                                far_appointment: { $first: "$commonInfo.far_appointment" },
                                status_logs: { $first: "$commonInfo.status_logs" },
                                status: { $first: "$commonInfo.status" },
                                created_at: { $first: "$commonInfo.created_at" },
                                updated_at: { $first: "$commonInfo.updated_at" },
                                results: {
                                    $push: {
                                        lis_lab_indicator_id: "$resultDetail.lis_lab_indicator_id",
                                        lab_indicator_value: "$resultDetail.lab_indicator_value",
                                        device_lab_indicator_value: "$resultDetail.device_lab_indicator_value",
                                        ranges: "$resultDetail.ranges",
                                        unit: "$resultDetail.unit",
                                        order: "$resultDetail.order",
                                        range_age: "$resultDetail.range_age",
                                        status: "$resultDetail.status",
                                        created_at: "$commonInfo.created_at",
                                        updated_at: "$commonInfo.updated_at",
                                        entered_by: "$resultDetail.entered_by",
                                        entered_at: "$resultDetail.entered_at",
                                        reviewed_by: "$resultDetail.reviewed_by",
                                        reviewed_at: "$resultDetail.reviewed_at",
                                    },
                                },
                            },
                        },
                        
                        // Định dạng kết quả cuối cùng
                        {
                            $project: {
                                _id: 0,
                                test_list_name: 1,
                                test_result_id: 1,
                                near_appointment: 1,
                                far_appointment: 1,
                                status_logs: 1,
                                status: 1,
                                results: 1,
                            },
                        },
                    ],
                },
            },

            // Xử lý kết quả từ $facet để tạo cấu trúc cuối cùng
            {
                $project: {
                    test_request: { $arrayElemAt: ["$test_request", 0] },
                    test_results: "$test_results",
                },
            },
        ]);
    }

    getTestRequestStats(
        groupBy: "day" | "month",
        startDate?: Date,
        endDate?: Date
    ) {
        const groupByFormat =
            groupBy === "day"
                ? { $dateToString: { format: "%Y-%m-%d", date: "$created_at" } }
                : { $dateToString: { format: "%Y-%m", date: "$created_at" } };

        // Build match condition dynamically
        const match: Record<string, any> = {};
        if (startDate || endDate) {
            match.created_at = {};
            if (startDate) match.created_at.$gte = startDate;
            if (endDate) match.created_at.$lte = endDate;
        }

        return TestRequestModel.aggregate([
            // Match test requests within the date range if provided
            ...(Object.keys(match).length ? [{ $match: match }] : []),
            // Group by date and status
            {
                $group: {
                    _id: {
                        date: groupByFormat,
                        status: "$status",
                    },
                    count: { $sum: 1 },
                },
            },
            // Project fields for easier processing
            {
                $project: {
                    _id: 0,
                    date: "$_id.date",
                    status: "$_id.status",
                    count: 1,
                },
            },
            // Group by date, split by status
            {
                $group: {
                    _id: "$date",
                    completed: {
                        $sum: {
                            $cond: [
                                { $in: ["$status", [TestRequestStatus.COMPLETED, TestRequestStatus.SENT]] },
                                "$count",
                                0,
                            ],
                        },
                    },
                    cancelled: {
                        $sum: {
                            $cond: [
                                { $eq: ["$status", TestRequestStatus.CANCELED] },
                                "$count",
                                0,
                            ],
                        },
                    },
                },
            },
            {
                $project: {
                    _id: 0,
                    date: "$_id",
                    completed: 1,
                    cancelled: 1,
                },
            },
            // Sort by date
            {
                $sort: { date: 1 },
            },
        ]);
    }

    getSampleStatsPie(
        startDate?: Date,
        endDate?: Date
    ) {
        // Build match condition dynamically
        const match: Record<string, any> = {};
        if (startDate || endDate) {
            match.created_at = {};
            if (startDate) match.created_at.$gte = startDate;
            if (endDate) match.created_at.$lte = endDate;
        }

        return SampleModel.aggregate([
            // Match samples within the date range if provided
            ...(Object.keys(match).length ? [{ $match: match }] : []),
            // Lookup to join with sampletypes collection
            {
                $lookup: {
                    from: "sampletypes",
                    localField: "sample_type",
                    foreignField: "_id",
                    as: "sampleTypeDetail",
                },
            },
            // Unwind sampleTypeDetail to get type_name
            {
                $unwind: {
                    path: "$sampleTypeDetail",
                    preserveNullAndEmptyArrays: false,
                },
            },
            // Group by sample_type.type_name
            {
                $group: {
                    _id: "$sampleTypeDetail.type_name",
                    count: { $sum: 1 },
                },
            },
            // Format the result for pie chart
            {
                $project: {
                    _id: 0,
                    name: "$_id",
                    count: 1,
                },
            },
        ]);
    }

    getTestServicesRatio(
        startDate?: Date,
        endDate?: Date
    ) {
        // Xây dựng điều kiện lọc theo thời gian nếu có
        const dateFilter: any = {};
        if (startDate) {
            dateFilter.$gte = startDate;
        }
        if (endDate) {
            dateFilter.$lte = endDate;
        }

        // Tạo match stage dựa trên điều kiện thời gian
        const matchStage =
            Object.keys(dateFilter).length > 0
                ? { $match: { created_at: dateFilter } }
                : { $match: {} };

        // Dựng pipeline thống kê
        return TestRequestModel.aggregate([
            // 1. Lọc các test request theo thời gian nếu có
            matchStage,

            // 2. Tách từng test_list thành document riêng
            { $unwind: "$test_lists" },

            // 3. Nhóm theo tên dịch vụ (test_list_name)
            {
            $group: {
                _id: "$test_lists.test_list_name",
                count: { $sum: 1 },
            },
            },

            // 4. Tính tổng số lượng tất cả dịch vụ
            {
            $group: {
                _id: null,
                services: {
                $push: {
                    name: "$_id",
                    count: "$count",
                },
                },
                totalCount: { $sum: "$count" },
            },
            },

            // 5. Tính tỷ lệ phần trăm cho từng dịch vụ
            {
            $project: {
                _id: 0,
                services: {
                $map: {
                    input: "$services",
                    as: "service",
                    in: {
                    name: "$$service.name",
                    count: "$$service.count",
                    percentage: {
                        $cond: [
                        { $eq: ["$totalCount", 0] },
                        0,
                        {
                            $multiply: [
                            { $divide: ["$$service.count", "$totalCount"] },
                            100,
                            ],
                        },
                        ],
                    },
                    },
                },
                },
                totalCount: 1,
            },
            },
        ]);
    }
}
