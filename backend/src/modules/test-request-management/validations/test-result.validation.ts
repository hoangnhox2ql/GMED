import { Types } from "mongoose";

import {
    object,
    string,
    TypeOf,
    date,
    boolean,
    number,
    array,
    coerce,
} from "zod";

import { TestRequestPriority } from "../../../enums/test-request.enum";

import { FindQuerySchema } from "../../../validation/find-query.validation";

const MAX_SAMPLE_CODE_LENGTH = 100;
const MAX_INDICATOR_CODE_LENGTH = 100;
const MAX_RESULT_VALUE_LENGTH = 500;

const RequiredTrimmedString = (fieldLabel: string, max: number) =>
    string({
        required_error: `${fieldLabel} là bắt buộc`,
    })
        .trim()
        .min(1, `${fieldLabel} không được để trống`)
        .max(max, `${fieldLabel} không được vượt quá ${max} ký tự`);

const assertUniqueIndicators = <
    T extends { lis_lab_indicator_id: string }
>(
    items: T[],
    ctx: { addIssue: (issue: any) => void }
) => {
    const seen = new Set<string>();
    for (const item of items) {
        if (seen.has(item.lis_lab_indicator_id)) {
            ctx.addIssue({
                code: "custom",
                message: "Danh sách chỉ số xét nghiệm không được trùng lặp",
            });
            return;
        }
        seen.add(item.lis_lab_indicator_id);
    }
};

export const CreateTestResult = object({
    sample_code: RequiredTrimmedString("Mã mẫu", MAX_SAMPLE_CODE_LENGTH),
    result_value: array(
        object({
            lis_lab_indicator_id: RequiredTrimmedString(
                "Mã chỉ số xét nghiệm",
                MAX_INDICATOR_CODE_LENGTH
            ),
            lab_indicator_value: RequiredTrimmedString(
                "Giá trị chỉ số xét nghiệm",
                MAX_RESULT_VALUE_LENGTH
            ),
            entered_by: string().optional(),
            entered_at: date().optional(),
        })
    )
        .min(1, "Ít nhất một chỉ số cần nhập kết quả")
        .superRefine(assertUniqueIndicators),
});

export const FindTestResultsGroupsQuerySchema = FindQuerySchema.extend({
    priority: string()
        .optional()
        .transform((val) => (val ? val.split(",").map(Number) : undefined))
        .refine(
            (val) =>
                !val ||
                val.every((s) =>
                    Object.values(TestRequestPriority).includes(s as any)
                ),
            {
                message: "Mức ưu tiên không hợp lệ",
            }
        ),
    sample_type: string()
        .optional()
        .transform((val) =>
            val ? val.split(",").map((item) => item.trim()) : undefined
        )
        .refine(
            (val) =>
                val === undefined ||
                val.every((id) => Types.ObjectId.isValid(id)),
            {
                message: "ID loại mẫu không hợp lệ",
            }
        ),
    start_date: coerce.date().optional(),
    end_date: coerce.date().optional(),
}).refine((val) => !val.start_date || !val.end_date || val.end_date >= val.start_date, {
    message: "Ngày kết thúc phải lớn hơn hoặc bằng ngày bắt đầu",
    path: ["end_date"],
});

export const GetTestResultsByIdsSchema = object({
    ids: string()
        .transform((val) => val.split(",").map((item) => item.trim()))
        .refine((val) => val.every((id) => Types.ObjectId.isValid(id)), {
            message: "ID kết quả xét nghiệm không hợp lệ",
        }),
});

export const UpdateResultValueSchema = array(
    object({
        lis_lab_indicator_id: RequiredTrimmedString(
            "Mã chỉ số",
            MAX_INDICATOR_CODE_LENGTH
        ),
        lab_indicator_value: string()
            .trim()
            .min(1, "Giá trị chỉ số không được để trống")
            .max(MAX_RESULT_VALUE_LENGTH, `Giá trị chỉ số không được vượt quá ${MAX_RESULT_VALUE_LENGTH} ký tự`)
            .optional(),
        status: boolean().optional(),
    }).refine(
        (val) =>
            val.lab_indicator_value !== undefined || val.status !== undefined,
        {
            message: "Cần gửi giá trị hoặc trạng thái duyệt cho chỉ số",
        }
    )
).min(1, {
    message: "Ít nhất một chỉ số cần cập nhật",
}).superRefine(assertUniqueIndicators);
