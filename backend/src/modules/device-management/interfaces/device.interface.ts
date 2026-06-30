import { Types } from "mongoose";
import { IDeviceTestIndex } from "./device-test-index.interface";

export interface ITcpClientParameters {
    ip_address: string;
    port: number;
}

export interface ITcpServerParameters {
    ip_address: string;
    port: number;
}

export interface ISerialParameters {
    port: string;
    baud_rate: number;
    parity: number;
    data_bits: number;
    stop_bits: number;
}

export interface ITechnicalLink {
    tcp_client?: ITcpClientParameters;
    tcp_server?: ITcpServerParameters;
    serial?: ISerialParameters;
}

export interface IDeviceCore {
    device_code: string;
    device_name: string;
    device_protocol: string;
}
export interface IDeviceOptional {
    device_type?: string;
    ip_device?: string;
    supplier?: string;
    device_encode?: string;
}
export interface IDeviceStatus {
    status: number;
    old_status?: number;
}
export interface IDeviceRelations {
    technical_link: ITechnicalLink;
    sample_type: Types.ObjectId;
    workstation: Types.ObjectId;
    device_test_indexes: IDeviceTestIndex[];
}
export interface IDeviceAudit {
    created_at: Date;
    updated_at: Date;
    created_by?: Types.ObjectId;
    updated_by?: Types.ObjectId;
}

export interface IDevice extends IDeviceCore, IDeviceOptional, IDeviceStatus, IDeviceRelations, IDeviceAudit { }
