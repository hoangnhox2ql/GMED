import { z } from "zod";
import { FindQuerySchema } from "../../../validation/find-query.validation";
import { Types } from "mongoose";

const MAX_CODE_LENGTH = 50;
const MAX_NAME_LENGTH = 200;
const MAX_DESCRIPTION_LENGTH = 1000;
const MAX_UNIT_LENGTH = 50;
const MAX_RANGE_AGE_LENGTH = 50;
const MAX_RANGE_VALUE_LENGTH = 200;

const NonEmptyTrimmedString = (fieldLabel: string, max: number) =>
    z
        .string()
        .trim()
        .min(1, `${fieldLabel} khong duoc de trong`)
        .max(max, `${fieldLabel} khong duoc vuot qua ${max} ky tu`);

const OptionalNonEmptyTrimmedString = (fieldLabel: string, max: number) =>
    NonEmptyTrimmedString(fieldLabel, max).optional();

const ObjectIdString = (fieldLabel: string) =>
    z.string().refine((val) => Types.ObjectId.isValid(val), {
        message: `${fieldLabel} khong hop le`,
    });

const TestCatalogueIdsSchema = z
    .array(ObjectIdString("ID danh muc dich vu"))
    .min(1, "It nhat mot danh muc dich vu")
    .superRefine((ids, ctx) => {
        if (new Set(ids).size !== ids.length) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: "Danh muc dich vu bi trung lap",
            });
        }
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

const RangeValuesSchema = z.object({
    female: OptionalNonEmptyTrimmedString("Khoang gia tri nu", MAX_RANGE_VALUE_LENGTH),
    male: OptionalNonEmptyTrimmedString("Khoang gia tri nam", MAX_RANGE_VALUE_LENGTH),
    red: OptionalNonEmptyTrimmedString("Khoang gia tri do", MAX_RANGE_VALUE_LENGTH),
    blue: OptionalNonEmptyTrimmedString("Khoang gia tri xanh", MAX_RANGE_VALUE_LENGTH),
    yellow: OptionalNonEmptyTrimmedString("Khoang gia tri vang", MAX_RANGE_VALUE_LENGTH),
    normal_values: OptionalNonEmptyTrimmedString(
        "Gia tri binh thuong",
        MAX_RANGE_VALUE_LENGTH
    ),
});

const TestIndexDocSchema = z.object({
    test_index_id: ObjectIdString("ID chi so xet nghiem"),
    unit: OptionalNonEmptyTrimmedString("Don vi", MAX_UNIT_LENGTH),
    order: z
        .number({
            required_error: "Thu tu khong duoc de trong",
        })
        .int("Thu tu phai la so nguyen")
        .min(1, "Thu tu phai lon hon 0"),
    range_age: OptionalNonEmptyTrimmedString("Nhom tuoi", MAX_RANGE_AGE_LENGTH),
    ranges: RangeValuesSchema.optional(),
});

export const CreateTestListSchema = z
    .object({
        test_list_code: OptionalNonEmptyTrimmedString(
            "Ma dich vu xet nghiem",
            MAX_CODE_LENGTH
        ),
        test_list_name: NonEmptyTrimmedString(
            "Ten dich vu xet nghiem",
            MAX_NAME_LENGTH
        ),
        description: OptionalNonEmptyTrimmedString("Mo ta", MAX_DESCRIPTION_LENGTH),
        status: z.boolean().optional(),
        sample_type: ObjectIdString("ID mau xet nghiem").optional(),
        test_catalogue: TestCatalogueIdsSchema,
        test_indices: z.array(TestIndexDocSchema).optional().default([]),
        far_appointment_days: z
            .number()
            .positive("So ngay hen xa phai la so duong")
            .optional(),
        near_appointment_hours: z
            .number()
            .positive("So gio hen gan phai la so duong")
            .optional(),
    })
    .refine((data) => data.test_indices.length === 0 || !!data.sample_type, {
        message:
            "Phai co mau xet nghiem (sample_type) khi co chi so xet nghiem",
        path: ["sample_type"],
    })
    .refine(
        (data) =>
            data.far_appointment_days !== undefined ||
            data.near_appointment_hours !== undefined,
        {
            message:
                "Phai cung cap mot trong hai thong tin: So ngay hen xa hoac So gio hen gan",
            path: ["far_appointment_days"],
        }
    )
    .refine(
        (data) =>
            !(
                data.far_appointment_days !== undefined &&
                data.near_appointment_hours !== undefined
            ),
        {
            message:
                "Khong duoc cung cap ca hai thong tin cung luc, chi chon mot trong hai: So ngay hen xa hoac So gio hen gan",
            path: ["near_appointment_hours"],
        }
    );

export const UpdateTestListSchema = z
    .object({
        test_list_code: OptionalNonEmptyTrimmedString(
            "Ma dich vu xet nghiem",
            MAX_CODE_LENGTH
        ),
        test_list_name: OptionalNonEmptyTrimmedString(
            "Ten dich vu xet nghiem",
            MAX_NAME_LENGTH
        ),
        description: OptionalNonEmptyTrimmedString("Mo ta", MAX_DESCRIPTION_LENGTH),
        status: z.boolean().optional(),
        sample_type: ObjectIdString("ID mau xet nghiem").optional(),
        test_catalogue: TestCatalogueIdsSchema.optional(),
        test_indices: z.array(TestIndexDocSchema).optional(),
        far_appointment_days: z
            .number()
            .positive("So ngay hen xa phai la so duong")
            .optional(),
        near_appointment_hours: z
            .number()
            .positive("So gio hen gan phai la so duong")
            .optional(),
    })
    .refine(
        (data) =>
            !(
                data.far_appointment_days !== undefined &&
                data.near_appointment_hours !== undefined
            ),
        {
            message:
                "Khong duoc cap nhat ca hai thong tin cung luc, chi duoc cap nhat mot trong hai: So ngay hen xa hoac So gio hen gan",
            path: ["near_appointment_hours"],
        }
    );

export const FindTestListQuerySchema = FindQuerySchema.extend({
    test_catalogue: ObjectIdString("ID loai dich vu").optional(),
    sample_type: ObjectIdString("ID loai mau").optional(),
    status: StrictBooleanQueryParam("Trang thai"),
});
