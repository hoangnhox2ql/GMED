import { z } from "zod";
import { Types } from "mongoose";
import { TestRequestPriority } from "../../../enums/test-request.enum";
import { Gender } from "../../../enums/gender.enum";
import { MAX_REQUESTED_TEST_LISTS } from "./test-request.validation";

const MAX_TEXT_LENGTH = 255;
const MAX_LONG_TEXT_LENGTH = 1000;

const OptionalTrimmedString = (fieldLabel: string, max = MAX_TEXT_LENGTH) =>
    z
        .string()
        .trim()
        .max(max, `${fieldLabel} không được vượt quá ${max} ký tự`)
        .optional()
        .transform((val) => (val ? val : undefined));

// Create a patient info schema for updates where all fields are truly optional
const createUpdatePatientInfoSchema = () => {
    return z.object({
        patient_name: OptionalTrimmedString("Tên bệnh nhân"),
        dob: z.coerce.date().optional(),
        gender: z.nativeEnum(Gender).optional(),
        address: OptionalTrimmedString("Địa chỉ", MAX_LONG_TEXT_LENGTH),
        phone: OptionalTrimmedString("Số điện thoại", 50),
        height: z.number().optional(),
        weight: z.number().optional(),
        blood_pressure: z.number().optional(),
        insurance_info: z.object({
            number_insurance: z
                .string()
                .trim()
                .min(1, "Mã bảo hiểm không được để trống")
                .max(MAX_TEXT_LENGTH, `Mã bảo hiểm không được vượt quá ${MAX_TEXT_LENGTH} ký tự`),
            start_date: z.coerce.date(),
            end_date: z.coerce.date(),
        }).optional(),
    });
};

export const UpdateTestRequestSchema = z
    .object({
        test_request: z.object({
            id_external_system: OptionalTrimmedString("Mã hệ thống ngoài"),
            doctor_infor: z.object({
                doctor_name: OptionalTrimmedString("Tên bác sĩ"),
                department: OptionalTrimmedString("Khoa phòng"),
                doctoral_degree: OptionalTrimmedString("Học vị bác sĩ"),
                diagnostic: OptionalTrimmedString("Chẩn đoán", MAX_LONG_TEXT_LENGTH),
            }).optional(),
            patient_infor: createUpdatePatientInfoSchema().optional(),
            priority: z.nativeEnum(TestRequestPriority).optional(),
        }).optional(),        
        test_lists: z
            .array(
                z.string().refine((val) => Types.ObjectId.isValid(val), {
                    message: "ID dịch vụ xét nghiệm không hợp lệ",
                })
            )
            .max(
                MAX_REQUESTED_TEST_LISTS,
                `Không được chọn quá ${MAX_REQUESTED_TEST_LISTS} dịch vụ xét nghiệm`
            )
            .superRefine((items, ctx) => {
                const uniqueIds = new Set(items);
                if (uniqueIds.size !== items.length) {
                    ctx.addIssue({
                        code: z.ZodIssueCode.custom,
                        message: "Danh sách dịch vụ xét nghiệm không được trùng lặp",
                    });
                }
            })
            .optional(),
    }).transform((val) => {
        return {
            test_request: val.test_request ? {
                ...val.test_request,
                patient_infor: val.test_request.patient_infor ? {
                    ...val.test_request.patient_infor,
                    insurance_info: val.test_request.patient_infor
                        .insurance_info
                        ? `${
                              val.test_request.patient_infor.insurance_info
                                  .number_insurance
                          } - ${val.test_request.patient_infor.insurance_info.start_date.toISOString()} - ${val.test_request.patient_infor.insurance_info.end_date.toISOString()}`
                        : undefined,
                } : undefined,
            } : undefined,
            test_lists: val.test_lists,
        };
    });;
