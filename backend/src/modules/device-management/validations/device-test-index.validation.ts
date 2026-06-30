import { Types } from "mongoose";
import { z } from "zod";
import { idSchema } from "../../../validation/objectid.validation";
import { FindQuerySchema } from "../../../validation/find-query.validation";

const RequiredTrimmedString = (fieldLabel: string, max = 100) =>
    z
        .string({ required_error: `${fieldLabel} không được để trống` })
        .trim()
        .min(1, `${fieldLabel} không được để trống`)
        .max(max, `${fieldLabel} không được vượt quá ${max} ký tự`);

const OptionalTrimmedString = (fieldLabel: string, max = 100) =>
    z
        .string()
        .trim()
        .max(max, `${fieldLabel} không được vượt quá ${max} ký tự`)
        .optional()
        .transform((val) => (val ? val : undefined));

const TestIndexId = RequiredTrimmedString("ID chỉ số xét nghiệm", 64).refine(
    (val) => Types.ObjectId.isValid(val),
    {
        message: "ID chỉ số xét nghiệm không hợp lệ",
    }
);

export const CreateDeviceTestIndexSchema = z.object({
    device_test_index: RequiredTrimmedString("Mã chỉ số trên máy", 100),
    device_unit: RequiredTrimmedString("Đơn vị trả về", 50),
    convert_to: z
        .number({ required_error: "Giá trị chuyển đổi không được để trống" })
        .finite("Giá trị chuyển đổi không hợp lệ")
        .positive("Giá trị chuyển đổi phải lớn hơn 0"),
    test_index: TestIndexId,
    status: z.boolean().optional(),
});

export const CreateManyDeviceTestIndexSchema = z.array(
    CreateDeviceTestIndexSchema
);

export const UpdateDeviceTestIndexSchema = z
    .object({
        device_test_index: OptionalTrimmedString("Mã chỉ số trên máy", 100),
        device_unit: OptionalTrimmedString("Đơn vị trả về", 50),
        convert_to: z
            .number()
            .finite("Giá trị chuyển đổi không hợp lệ")
            .positive("Giá trị chuyển đổi phải lớn hơn 0")
            .optional(),
        status: z.boolean().optional(),
    })
    .strict();

export const DeviceIdAndTestIndexIdSchema = idSchema.extend({
    test_index_id: TestIndexId,
});

export const FindDeviceTestIndexQuerySchema = FindQuerySchema;
