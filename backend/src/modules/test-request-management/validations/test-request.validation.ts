import { z } from "zod";
import { Gender } from "../../../enums/gender.enum";
import {
    TestRequestPriority,
    TestRequestStatus,
} from "../../../enums/test-request.enum";
import { Types } from "mongoose";
import { FindQuerySchema } from "../../../validation/find-query.validation";

const MAX_SAMPLE_FILTER_LENGTH = 100;
const MAX_TEXT_LENGTH = 255;
const MAX_LONG_TEXT_LENGTH = 1000;
export const MAX_REQUESTED_TEST_LISTS = 100;

const ObjectIdString = (fieldLabel: string) =>
    z
        .string({ required_error: `${fieldLabel} khong duoc de trong` })
        .trim()
        .refine((val) => Types.ObjectId.isValid(val), {
            message: `${fieldLabel} khong hop le`,
        });

const TrimmedOptionalString = (fieldLabel: string) =>
    z
        .string()
        .trim()
        .max(
            MAX_SAMPLE_FILTER_LENGTH,
            `${fieldLabel} khong duoc vuot qua ${MAX_SAMPLE_FILTER_LENGTH} ky tu`
        )
        .optional()
        .transform((val) => (val ? val : undefined));

const RequiredTrimmedString = (
    fieldLabel: string,
    max: number = MAX_TEXT_LENGTH
) =>
    z
        .string({ required_error: `${fieldLabel} khong duoc de trong` })
        .trim()
        .min(1, `${fieldLabel} khong duoc de trong`)
        .max(max, `${fieldLabel} khong duoc vuot qua ${max} ky tu`);

const OptionalTrimmedString = (
    fieldLabel: string,
    max: number = MAX_TEXT_LENGTH
) =>
    z
        .string()
        .trim()
        .max(max, `${fieldLabel} khong duoc vuot qua ${max} ky tu`)
        .optional()
        .transform((val) => (val ? val : undefined));

const UniqueArray = <T extends z.ZodTypeAny>(schema: T, fieldLabel: string) =>
    z
        .array(schema)
        .min(1, `It nhat mot ${fieldLabel}`)
        .max(
            MAX_REQUESTED_TEST_LISTS,
            `${fieldLabel} khong duoc vuot qua ${MAX_REQUESTED_TEST_LISTS}`
        )
        .superRefine((items, ctx) => {
            const seen = new Set<string>();
            items.forEach((item, index) => {
                const key = String(item);
                if (seen.has(key)) {
                    ctx.addIssue({
                        code: z.ZodIssueCode.custom,
                        message: `${fieldLabel} bi trung`,
                        path: [index],
                    });
                }
                seen.add(key);
            });
        });

const StrictBooleanQueryParam = (fieldLabel: string) =>
    z
        .string()
        .trim()
        .optional()
        .superRefine((val, ctx) => {
            if (val === undefined || val === "") {
                return;
            }

            const normalized = val.toLowerCase();
            if (normalized !== "true" && normalized !== "false") {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    message: `${fieldLabel} phai la true hoac false`,
                });
            }
        })
        .transform((val) => {
            if (!val) return undefined;
            return val.toLowerCase() === "true";
        });

// Helper function to create patient_infor validation
export const createPatientInfoSchema = () => {
    return z
        .object({
            patient_code: OptionalTrimmedString("Ma benh nhan"),
            external_patient_code: OptionalTrimmedString("Ma benh nhan ngoai"),
            patient_name: z
                .string({ required_error: "Ten benh nhan khong duoc de trong" })
                .trim()
                .min(1, "Ten benh nhan khong duoc de trong")
                .max(MAX_TEXT_LENGTH, `Ten benh nhan khong duoc vuot qua ${MAX_TEXT_LENGTH} ky tu`)
                .optional(),
            dob: z.coerce
                .date({
                    required_error: "Ngay sinh khong duoc de trong",
                })
                .optional(),
            gender: z
                .nativeEnum(Gender, {
                    required_error: "Gioi tinh khong duoc de trong",
                })
                .optional(),
            address: OptionalTrimmedString("Dia chi", MAX_LONG_TEXT_LENGTH),
            phone: OptionalTrimmedString("So dien thoai"),
            height: z.number().optional(),
            weight: z.number().optional(),
            blood_pressure: z.number().optional(),
            insurance_info: z
                .object({
                    number_insurance: z.string({
                        required_error: "So the bao hiem khong duoc de trong",
                    }).trim().min(1, "So the bao hiem khong duoc de trong").max(MAX_TEXT_LENGTH),
                    start_date: z.coerce.date({
                        required_error: "Ngay bat dau bao hiem khong duoc de trong",
                    }),
                    end_date: z.coerce.date({
                        required_error: "Ngay het han bao hiem khong duoc de trong",
                    }),
                })
                .optional(),
        })
        .refine(
            (data) => {
                if (!data.patient_code) {
                    return (
                        !!data.patient_name &&
                        !!data.dob &&
                        data.gender !== undefined
                    );
                }
                return true;
            },
            {
                message:
                    "Tên bệnh nhân, ngày sinh và giới tính là bắt buộc khi không có mã bệnh nhân",
                path: ["patient_code"],
            }
        );
};

export const CreateTestRequestSchema = z
    .object({
        test_request: z.object({
            id_external_system: OptionalTrimmedString("Ma he thong ngoai"),
            test_request_code: OptionalTrimmedString("Ma chi dinh"),
            doctor_infor: z.object({
                doctor_name: RequiredTrimmedString("Ten bac si"),
                department: RequiredTrimmedString("Khoa"),
                doctoral_degree: OptionalTrimmedString("Hoc vi"),
                diagnostic: RequiredTrimmedString("Chan doan", MAX_LONG_TEXT_LENGTH),
            }),
            patient_infor: createPatientInfoSchema(),
            priority: z.nativeEnum(TestRequestPriority).optional(),
        }),
        test_lists: UniqueArray(
            ObjectIdString("ID dich vu xet nghiem"),
            "dich vu xet nghiem"
        ),
    })
    .transform((val) => {
        return {
            test_request: {
                ...val.test_request,
                patient_infor: {
                    ...val.test_request.patient_infor,
                    insurance_info: val.test_request.patient_infor
                        .insurance_info
                        ? `${
                              val.test_request.patient_infor.insurance_info
                                  .number_insurance
                          } - ${val.test_request.patient_infor.insurance_info.start_date.toISOString()} - ${val.test_request.patient_infor.insurance_info.end_date.toISOString()}`
                        : undefined,
                },
            },
            test_lists: val.test_lists,
        };
    });

export const CreateTestRequestFromHISSchema = z
    .object({
        test_request: z.object({
            id_external_system: RequiredTrimmedString("Ma he thong ngoai"),
            test_request_code: OptionalTrimmedString("Ma chi dinh"),
            doctor_infor: z.object({
                doctor_name: RequiredTrimmedString("Ten bac si"),
                department: RequiredTrimmedString("Khoa"),
                doctoral_degree: OptionalTrimmedString("Hoc vi"),
                diagnostic: RequiredTrimmedString("Chan doan", MAX_LONG_TEXT_LENGTH),
            }),
            patient_infor: createPatientInfoSchema(),
            priority: z.nativeEnum(TestRequestPriority).optional(),
        }),
        test_lists: UniqueArray(
            RequiredTrimmedString("Ma dich vu xet nghiem"),
            "dich vu xet nghiem"
        ),
    })
    .transform((val) => {
        return {
            test_request: {
                ...val.test_request,
                test_request_code: val.test_request.id_external_system,
                patient_infor: {
                    ...val.test_request.patient_infor,
                    external_patient_code:
                        val.test_request.patient_infor.patient_code ??
                        val.test_request.patient_infor.external_patient_code,
                    patient_code: undefined,
                    insurance_info: val.test_request.patient_infor
                        .insurance_info
                        ? `${
                              val.test_request.patient_infor.insurance_info
                                  .number_insurance
                          } - ${val.test_request.patient_infor.insurance_info.start_date.toISOString()} - ${val.test_request.patient_infor.insurance_info.end_date.toISOString()}`
                        : undefined,
                },
            },
            test_lists: val.test_lists,
        };
    });

export const FindTestRequestQuerySchema = FindQuerySchema.extend({
    priority: z
        .string()
        .optional()
        .transform((val) => (val ? val.split(",").map(Number) : undefined))
        .refine(
            (val) =>
                !val ||
                val.every((s) =>
                    Object.values(TestRequestPriority).includes(s as any)
                ),
            {
                message: "Muc uu tien khong hop le",
            }
        ),
    status: z
        .string()
        .optional()
        .transform((val) => (val ? val.split(",").map(Number) : undefined))
        .refine(
            (val) =>
                !val ||
                val.every((s) =>
                    Object.values(TestRequestStatus).includes(s as any)
                ),
            {
                message: "Trang thai khong hop le",
            }
        ),
    start_date: z.coerce.date().optional(),
    end_date: z.coerce.date().optional(),
}).refine(
    (data) => {
        if (data.start_date && data.end_date) {
            return data.end_date > data.start_date;
        }
        return true;
    },
    {
        message: "Ngay ket thuc phai sau ngay bat dau",
        path: ["end_date"],
    }
);

export const FindSamplesByStatusQuerySchema = FindQuerySchema.extend({
    canceled: StrictBooleanQueryParam("Trang thai huy"),
    priority: z
        .string()
        .trim()
        .optional()
        .transform((val) => (val ? val.split(",").map(Number) : undefined))
        .refine(
            (val) =>
                !val ||
                val.every((s) =>
                    Object.values(TestRequestPriority).includes(s as any)
                ),
            {
                message: "Muc uu tien khong hop le",
            }
        ),
    patient_code: TrimmedOptionalString("Ma benh nhan"),
    sample_code: TrimmedOptionalString("Ma mau"),
    sample_type: z
        .string()
        .trim()
        .optional()
        .transform((val) =>
            val
                ? val
                      .split(",")
                      .map((item) => item.trim())
                      .filter(Boolean)
                : undefined
        )
        .transform((val) => (val && val.length > 0 ? val : undefined))
        .refine(
            (val) =>
                val === undefined ||
                val.every((sampleTypeId) => Types.ObjectId.isValid(sampleTypeId)),
            {
                message: "ID loai mau khong hop le",
            }
        ),
    start_date: z.coerce.date().optional(),
    end_date: z.coerce.date().optional(),
}).refine(
    (data) => {
        if (data.start_date && data.end_date) {
            return data.end_date > data.start_date;
        }
        return true;
    },
    {
        message: "Ngay ket thuc phai sau ngay bat dau",
        path: ["end_date"],
    }
);

export const TestRequestIdAndSampleIdSchema = z.object({
    testRequestId: ObjectIdString("ID chi dinh"),
    sampleId: ObjectIdString("ID mau"),
});

const normalizeStatsDateRange = <
    T extends { groupBy: "day" | "month"; startDate?: Date; endDate?: Date },
>(
    data: T
) => {
    if (data.groupBy === "month") {
        let { startDate, endDate } = data;
        if (startDate) {
            startDate = new Date(
                startDate.getFullYear(),
                startDate.getMonth(),
                1
            );
        }
        if (endDate) {
            endDate = new Date(
                endDate.getFullYear(),
                endDate.getMonth() + 1,
                0
            );
        }
        return { ...data, startDate, endDate };
    }
    return data;
};

const validStatsDateRange = (data: { startDate?: Date; endDate?: Date }) => {
    if (data.startDate && data.endDate) {
        return data.endDate > data.startDate;
    }
    return true;
};

export const TestRequestStatsQuerySchema = z
    .object({
        type: z.enum(["request", "sample"], {
            required_error: "Loai thong ke khong duoc de trong",
        }),
        groupBy: z.enum(["day", "month"], {
            required_error: "Cach nhom du lieu khong duoc de trong",
        }),
        startDate: z.coerce.date().optional(),
        endDate: z.coerce.date().optional(),
    })
    .transform(normalizeStatsDateRange)
    .refine(validStatsDateRange, {
        message: "Ngay ket thuc phai sau ngay bat dau",
        path: ["endDate"],
    });

export const TestServicesRatioQuerySchema = z
    .object({
        groupBy: z.enum(["day", "month"], {
            required_error: "Cach nhom du lieu khong duoc de trong",
        }),
        startDate: z.coerce.date().optional(),
        endDate: z.coerce.date().optional(),
    })
    .transform(normalizeStatsDateRange)
    .refine(validStatsDateRange, {
        message: "Ngay ket thuc phai sau ngay bat dau",
        path: ["endDate"],
    });

export const CancelTestListSchema = z.object({
    test_request_id: ObjectIdString("ID chi dinh"),
    test_list_id: ObjectIdString("ID danh sach xet nghiem"),
});

export const SampleCodeSchema = z.object({
    sampleCode: RequiredTrimmedString("Ma mau"),
});
