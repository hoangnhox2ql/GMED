import { Types } from "mongoose";
import { z } from "zod";

const ObjectIdString = (fieldLabel: string) =>
    z
        .string({ required_error: `${fieldLabel} khong duoc de trong` })
        .trim()
        .refine((val) => Types.ObjectId.isValid(val), {
            message: `${fieldLabel} khong hop le`,
        });

export const RecordSampleSchema = z.object({
    sample_id: ObjectIdString("ID mau"),
    test_request_id: ObjectIdString("ID chi dinh"),
});

export const AnalyzeSampleSchema = z.object({
    devices: z
        .array(ObjectIdString("ID thiet bi"))
        .min(1, "Can it nhat mot thiet bi")
        .refine((ids) => new Set(ids).size === ids.length, {
            message: "Danh sach thiet bi khong duoc trung lap",
        }),
});

export const DeviceUsageStatsQuerySchema = z
    .object({
        groupBy: z.enum(["day", "month"]).optional(),
        startDate: z.coerce.date().optional(),
        endDate: z.coerce.date().optional(),
    })
    .transform((data) => {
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
    })
    .refine(
        (data) => {
            if (data.startDate && data.endDate) {
                return data.endDate > data.startDate;
            }
            return true;
        },
        {
            message: "Ngay ket thuc phai sau ngay bat dau",
            path: ["endDate"],
        }
    );

export const UpdateAppointmentSchema = z
    .object({
        sample_id: ObjectIdString("ID mau"),
        test_request_id: ObjectIdString("ID chi dinh"),
        near_appointment: z.coerce.date().optional(),
        far_appointment: z.coerce.date().optional(),
    })
    .refine(
        (data) =>
            data.near_appointment !== undefined ||
            data.far_appointment !== undefined,
        {
            message: "Phai cap nhat it nhat mot ngay hen",
            path: ["near_appointment"],
        }
    );

export const CancelSampleSchema = z.object({
    sample_id: ObjectIdString("ID mau"),
    test_request_id: ObjectIdString("ID chi dinh"),
});
