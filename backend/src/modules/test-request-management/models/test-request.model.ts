import { Schema, model } from "mongoose";
import {
  IPatientInfor,
  ITestExecution,
  ITestListDoc,
  ITestRequest,
} from "../interfaces/test-request.interface";
import { IDoctorInfor } from "../interfaces/appointment.interface";
import {
  TestRequestPriority,
  TestRequestStatus,
} from "../../../enums/test-request.enum";
import { Gender } from "../../../enums/gender.enum";
import sequencePlugin from "../../../utils/sequence-plugin";
import { TestRequestTestListStatus } from "../../../enums/test-request-test-list.enum";

const doctorInforSchema = new Schema<IDoctorInfor>(
  {
    doctor_name: {
      type: String,
      required: [true, "Doctor name is required"],
    },
    department: {
      type: String,
      required: [true, "Department is required"],
    },
    doctoral_degree: {
      type: String,
    },
    diagnostic: {
      type: String,
    },
  },
  { _id: false }
);

const patientInforSchema = new Schema<IPatientInfor>(
  {
    patient_code: {
      type: String,
      required: [true, "Patient code is required"],
    },
    external_patient_code: {
      type: String,
    },
    patient_name: {
      type: String,
      required: [true, "Patient name is required"],
    },
    dob: { type: Date, required: [true, "Date of birth is required"] },
    gender: {
      type: Number,
      enum: Object.values(Gender),
      required: [true, "Gender is required"],
    },
    address: { type: String },
    phone: { type: String },
    weight: { type: Number },
    height: { type: Number },
    blood_pressure: { type: Number },
    insurance_info: { type: String },
  },
  { _id: false }
);

const testExecutionSchema = new Schema<ITestExecution>(
  {
    ordinal_number: {
      type: Number,
      default: 1,
    },
    sample: {
      type: Schema.Types.ObjectId,
      ref: "Sample",
      required: [true, "Sample ID is required"],
    },
    sample_code: {
      type: String,
      required: [true, "Sample code is required"],
    },
  },
  { _id: false }
);

const testListDocSchema = new Schema<ITestListDoc>(
  {
    test_list_name: {
      type: String,
      required: [true, "Test list name is required"],
    },
    test_list_code: {
      type: String,
      required: [true, "Test list code is required"],
    },
    status_logs: [
      {
        type: String,
      },
    ],
    status: {
      type: Number,
      enum: Object.values(TestRequestTestListStatus),
    },
    test_list: {
      type: Schema.Types.ObjectId,
      ref: "TestList",
      required: [true, "Test list ID is required"],
    },
    test_execution: [testExecutionSchema],
    near_appointment: {
      type: Date,
    },
    far_appointment: {
      type: Date,
    },
  },
  {
    _id: false,
  }
);

const testRequestSchema = new Schema<ITestRequest>(
  {
    external_system_code: {
      type: String,
    },
    test_request_code: {
      type: String,
      unique: true,
    },
    request_date: {
      type: Date,
      default: Date.now,
    },
    priority: {
      type: Number,
      enum: Object.values(TestRequestPriority),
      default: TestRequestPriority.NORMAL,
    },
    doctor_infor: { type: doctorInforSchema, required: true },
    patient_infor: { type: patientInforSchema, required: true },
    status_logs: [
      {
        type: String,
      },
    ],
    status: {
      type: Number,
      enum: Object.values(TestRequestStatus),
      default: TestRequestStatus.PROCESSING,
    },
    created_by: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    updated_by: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    test_lists: [testListDocSchema],
  },
  {
    timestamps: {
      createdAt: "created_at",
      updatedAt: "updated_at",
    },
  }
);

testRequestSchema.index({
  "test_lists.status": 1,
  priority: -1,
  created_at: -1,
});
testRequestSchema.index({ status: 1, priority: -1, request_date: 1 });
testRequestSchema.index({ request_date: -1 });
testRequestSchema.index({ "test_lists.test_list": 1, "test_lists.status": 1 });
testRequestSchema.index({ "test_lists.test_execution.sample": 1 });
testRequestSchema.index({ "test_lists.test_execution.sample_code": 1 });
testRequestSchema.index({
  "test_lists.test_execution.sample_code": 1,
  "test_lists.status": 1,
});
testRequestSchema.index({ "patient_infor.patient_code": 1 });
testRequestSchema.index({ "patient_infor.external_patient_code": 1 });

testRequestSchema.plugin(sequencePlugin, {
  fields: {
    test_request_code: {
      prefix: "TR",
      startWith: "100000001",
    },
  },
});

export const TestRequestModel = model<ITestRequest>(
  "TestRequest",
  testRequestSchema
);
