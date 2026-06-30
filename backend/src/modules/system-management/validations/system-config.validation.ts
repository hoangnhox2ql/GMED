import { array, boolean, never, number, object, optional, string } from "zod";

export const ReportTemplateSchema = object({
    id: string().trim().min(1).max(160),
    filename: string().trim().min(1).max(255),
    displayName: string().trim().min(1).max(120),
    isDefault: optional(boolean()),
    createdAt: optional(string()),
    updatedAt: optional(string()),
});

export const UpdateSystemConfigSchema = object({
    fontSize: optional(number().min(8, "Cỡ chữ tối thiểu là 8").max(32, "Cỡ chữ tối đa là 32")),
    categoryPrefix: optional(
        string()
            .trim()
            .min(1, "Ma tien to khong duoc de trong")
            .max(10, "Ma tien to khong qua 10 ky tu")
    ),
    keyExpiration: optional(number().min(1, "Thoi gian het han toi thieu la 1 ngay")),
    hisEndpoint: optional(string().trim().url("Dia chi HIS khong dung dinh dang")),
    reportTemplate: optional(never()),
    reportTemplates: optional(never()),
}).strict();

export const SetConfigSchema = object({
    value: string({ required_error: "Gia tri la bat buoc" }).max(
        5000,
        "Gia tri khong duoc vuot qua 5000 ky tu"
    ),
});
