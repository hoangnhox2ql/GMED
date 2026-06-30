import { Schema, model } from "mongoose";

import {
    IDevice,
    ITechnicalLink,
    ITcpClientParameters,
    ITcpServerParameters,
    ISerialParameters,
} from "../interfaces/device.interface";

import { DeviceStatus } from "../enums/device.enum";
import { IDeviceTestIndex } from "../interfaces/device-test-index.interface";

const tcpClientParametersSchema = new Schema<ITcpClientParameters>(
    {
        ip_address: {
            type: String,
            required: [true, "IP address is required"],
            // unique: true,
        },
        port: {
            type: Number,
            required: [true, "Port is required"],
        },
    },
    { _id: false }
);

const tcpServerParametersSchema = new Schema<ITcpServerParameters>(
    {
        ip_address: {
            type: String,
            required: [true, "IP address is required"],
            // unique: true,
        },
        port: {
            type: Number,
            required: [true, "Port is required"],
        },
    },
    { _id: false }
);

const serialParametersSchema = new Schema<ISerialParameters>(
    {
        port: {
            type: String,
            required: [true, "Port is required"],
        },
        baud_rate: {
            type: Number,
            required: [true, "Baud rate is required"],
        },
        parity: {
            type: Number,
            required: [true, "Parity is required"],
        },
        data_bits: {
            type: Number,
            required: [true, "Data bits is required"],
        },
        stop_bits: {
            type: Number,
            required: [true, "Stop bits is required"],
        },
    },
    { _id: false }
);

const technicalLinkSchema = new Schema<ITechnicalLink>(
    {
        tcp_client: tcpClientParametersSchema,
        tcp_server: tcpServerParametersSchema,
        serial: serialParametersSchema,
    },
    { _id: false }
);

const deviceTestIndexSchema = new Schema<IDeviceTestIndex>(
    {
        device_test_index: {
            type: String,
            required: [true, "Device test index is required"],
        },
        device_unit: {
            type: String,
            required: [true, "Device unit is required"],
        },
        convert_to: {
            type: Number,
            required: [true, "Convert to is required"],
        },
        status: {
            type: Boolean,
            default: true,
        },
        test_index: {
            type: Schema.Types.ObjectId,
            ref: "TestIndex",
        },
    },
    {
        _id: false,
    }
);

const deviceSchema = new Schema<IDevice>(
    {
        device_code: {
            type: String,
            required: [true, "Device code is required"],
            unique: true,
        },
        device_type: {
            type: String,
        },
        device_protocol: {
            type: String,
            required: [true, "Device protocol is required"],
        },
        ip_device: {
            type: String,
        },
        device_name: {
            type: String,
            required: [true, "Device name is required"],
            unique: true,
        },
        supplier: {
            type: String,
        },
        status: {
            type: Number,
            enum: Object.values(DeviceStatus),
            default: DeviceStatus.NOT_CHECKED,
        },
        old_status: {
            type: Number,
            enum: Object.values(DeviceStatus),
        },
        device_encode: {
            type: String,
        },
        created_by: { type: Schema.Types.ObjectId, ref: "User" },
        updated_by: { type: Schema.Types.ObjectId, ref: "User" },
        technical_link: technicalLinkSchema,
        sample_type: {
            type: Schema.Types.ObjectId,
            ref: "SampleType",
            required: [true, "Sample type is required"],
        },
        workstation: {
            type: Schema.Types.ObjectId,
            ref: "Workstation",
            required: [true, "Workstation is required"],
        },
        device_test_indexes: [deviceTestIndexSchema],
    },
    {
        timestamps: {
            createdAt: "created_at",
            updatedAt: "updated_at",
        },
    }
);

deviceSchema.index({ status: 1, created_at: -1 }, { name: "devices_status_created_at_idx" });
deviceSchema.index({ workstation: 1, status: 1 }, { name: "devices_workstation_status_idx" });
deviceSchema.index({ sample_type: 1, status: 1 }, { name: "devices_sample_type_status_idx" });
deviceSchema.index({ supplier: 1, status: 1 }, { name: "devices_supplier_status_idx" });
deviceSchema.index({ "device_test_indexes.test_index": 1 }, { name: "devices_test_index_idx" });
deviceSchema.index({ "device_test_indexes.device_test_index": 1 }, { name: "devices_device_test_index_idx" });
deviceSchema.index(
    {
        "technical_link.tcp_client.ip_address": 1,
        "technical_link.tcp_client.port": 1,
    },
    {
        name: "devices_tcp_client_idx",
        sparse: true,
    }
);
deviceSchema.index(
    {
        "technical_link.tcp_server.ip_address": 1,
        "technical_link.tcp_server.port": 1,
    },
    {
        name: "devices_tcp_server_idx",
        sparse: true,
    }
);

export const DeviceModel = model<IDevice>("Device", deviceSchema);
