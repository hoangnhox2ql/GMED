import { Types } from "mongoose";
import { z } from "zod";
import { FindQuerySchema } from "../../../validation/find-query.validation";
import { validateOutboundUrl } from "../../../utils/outbound-http-policy";
import { DeviceStatus } from "../enums/device.enum";

const MAX_SHORT_TEXT = 100;
const MAX_LONG_TEXT = 200;

const ValidDeviceStatus = z.union([
    z.literal(DeviceStatus.ACTIVE),
    z.literal(DeviceStatus.INACTIVE),
]);

const RequiredTrimmedString = (fieldLabel: string, max = MAX_SHORT_TEXT) =>
    z
        .string({ required_error: `${fieldLabel} không được để trống` })
        .trim()
        .min(1, `${fieldLabel} không được để trống`)
        .max(max, `${fieldLabel} không được vượt quá ${max} ký tự`);

const OptionalTrimmedString = (fieldLabel: string, max = MAX_SHORT_TEXT) =>
    z
        .string()
        .trim()
        .max(max, `${fieldLabel} không được vượt quá ${max} ký tự`)
        .optional()
        .transform((val) => (val ? val : undefined));

const ObjectIdString = (fieldLabel: string) =>
    RequiredTrimmedString(fieldLabel, 64).refine(
        (val) => Types.ObjectId.isValid(val),
        {
            message: `${fieldLabel} không hợp lệ`,
        }
    );

const IpAddress = z
    .string({ required_error: "Địa chỉ IP không được để trống" })
    .trim()
    .ip({ message: "Địa chỉ IP không hợp lệ" });

const Port = z
    .number({ required_error: "Port không được để trống" })
    .int("Port phải là số nguyên")
    .min(1, "Port không hợp lệ")
    .max(65535, "Port không hợp lệ");

const TcpParametersSchema = z.object({
    ip_address: IpAddress,
    port: Port,
});

const SerialParametersSchema = z.object({
    port: RequiredTrimmedString("Port serial", 50),
    baud_rate: z
        .number({ required_error: "Baud rate không được để trống" })
        .int("Baud rate phải là số nguyên")
        .positive("Baud rate phải lớn hơn 0"),
    parity: z
        .number({ required_error: "Parity không được để trống" })
        .int("Parity phải là số nguyên")
        .min(0, "Parity không hợp lệ")
        .max(4, "Parity không hợp lệ"),
    data_bits: z
        .number({ required_error: "Data bits không được để trống" })
        .int("Data bits phải là số nguyên")
        .min(5, "Data bits không hợp lệ")
        .max(8, "Data bits không hợp lệ"),
    stop_bits: z
        .number({ required_error: "Stop bits không được để trống" })
        .refine((val) => val === 1 || val === 1.5 || val === 2, {
            message: "Stop bits không hợp lệ",
        }),
});

const TechnicalLinkSchema = z
    .object({
        tcp_client: TcpParametersSchema.optional(),
        tcp_server: TcpParametersSchema.optional(),
        serial: SerialParametersSchema.optional(),
    })
    .refine((data) => data.tcp_client || data.tcp_server || data.serial, {
        message:
            "Ít nhất một trong các trường tcp_client, tcp_server hoặc serial phải được cung cấp",
        path: ["technical_link"],
    });

const WorkstationLink = RequiredTrimmedString("Workstation link", MAX_LONG_TEXT)
    .url("Workstation link không hợp lệ")
    .superRefine((val, ctx) => {
        try {
            validateOutboundUrl(val);
        } catch (error: any) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: error?.message || "Workstation link không hợp lệ",
            });
        }
    });

export const CreateDeviceSchema = z.object({
    device_code: RequiredTrimmedString("Mã thiết bị", MAX_SHORT_TEXT),
    device_protocol: RequiredTrimmedString("Giao thức thiết bị", MAX_SHORT_TEXT),
    device_name: RequiredTrimmedString("Tên thiết bị", MAX_LONG_TEXT),
    device_type: OptionalTrimmedString("Loại thiết bị", MAX_SHORT_TEXT),
    supplier: OptionalTrimmedString("Nhà cung cấp", MAX_LONG_TEXT),
    ip_device: OptionalTrimmedString("IP thiết bị", MAX_SHORT_TEXT),
    status: ValidDeviceStatus,
    device_encode: OptionalTrimmedString("Device encode", MAX_SHORT_TEXT).refine(
        (val) => !val || /^[a-zA-Z0-9]+$/.test(val),
        {
            message:
                "Device encode không được chứa ký tự đặc biệt hoặc ký tự tiếng Việt",
        }
    ),
    technical_link: TechnicalLinkSchema,
    sample_type: ObjectIdString("ID loại mẫu"),
    workstation: ObjectIdString("ID workstation"),
});

export const DeviceTestSchema = z.object({
    device_name: CreateDeviceSchema.shape.device_name,
    technical_link: CreateDeviceSchema.shape.technical_link,
    workstation: CreateDeviceSchema.shape.workstation,
});

export const UpdateDeviceSchema = CreateDeviceSchema.omit({
    status: true,
})
    .partial()
    .strict();

const DeviceStatusQuerySchema = z
    .string()
    .trim()
    .optional()
    .superRefine((val, ctx) => {
        if (!val) {
            return;
        }

        const statuses = val.split(",");
        for (const status of statuses) {
            if (!/^\d+$/.test(status)) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    message: "Trạng thái không hợp lệ",
                });
                return;
            }

            const parsed = Number(status);
            if (!Object.values(DeviceStatus).includes(parsed as any)) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    message: "Trạng thái không hợp lệ",
                });
                return;
            }
        }
    })
    .transform((val) => (val ? val.split(",").map(Number) : undefined));

export const FindDeviceQuerySchema = FindQuerySchema.extend({
    supplier: OptionalTrimmedString("Nhà cung cấp", MAX_LONG_TEXT),
    sample_type: z
        .string()
        .trim()
        .optional()
        .refine((val) => val === undefined || Types.ObjectId.isValid(val), {
            message: "ID loại mẫu không hợp lệ",
        }),
    status: DeviceStatusQuerySchema,
});

export const WorkstationLinkSchema = WorkstationLink;
