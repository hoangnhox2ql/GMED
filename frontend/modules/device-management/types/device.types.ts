import { DeviceProtocol, DeviceType, DeviceStatus } from '@/modules/device-management/enums/device.enum';
import { LazyParams } from '@/modules/master-data/types/base-types';
import { DataTablePageEvent, DataTableSortEvent } from 'primereact/datatable';

// ==== Entity phụ (supporting types) ====
export interface Workstation {
    _id: string;
    name: string;
}

export interface SampleType {
    _id: string;
    type_name: string;
    sample_type_code: string;
    sample_type_name?: string;
}

export interface ITcpServerParameters {
    ip_address: string;
    port: string;
}

export interface ISerialParameters {
    port: string;
    baud_rate: string;
    parity: string;
    data_bits: string;
    stop_bits: string;
}

export interface TechnicalLink {
    tcp_client?: ITcpServerParameters;
    tcp_server?: ITcpServerParameters;
    serial?: ISerialParameters;
}

export interface IDeviceData {
    _id?: string;
    device_code: string;
    device_name: string;
    supplier: string;
    status: number;
    device_type?: DeviceType;
    workstation?: Workstation;
    sample_type?: SampleType;
    technical_link?: TechnicalLink;
}
export interface IDeviceIndicator {
    device_test_index: string;
    device_unit: string;
    convert_to: number;
    status: boolean;
    test_index: string;
}
export type DeviceData = {
    // Định danh chính
    _id: string;
    device_code: string;
    device_name: string;

    // Phân loại/quan hệ
    device_type: DeviceType;
    device_protocol: DeviceProtocol;
    supplier: string;
    workstation: Workstation;

    // Thông tin kỹ thuật
    ip_device?: string;
    technical_link?: TechnicalLink;
    status: DeviceStatus;

    // Loại mẫu liên kết
    sample_type: SampleType;

    // Audit fields
    createdAt?: string;
    updatedAt?: string;
    createdBy?: { _id: string; username: string };
    updatedBy?: { _id: string; username: string };

    // Quan hệ mở rộng
    device_test_indexes?: Array<{
        _id: string;
        device_test_index: string;
        device_unit: string;
        convert_to: number;
        status: boolean;
        test_index: {
            _id: string;
            test_index_code: string;
            index_name: string;
            unit: string;
            updated_at?: string;
        };
    }>;
};

export interface CreateDeviceRequest {
    device_code: string;
    device_name: string;
    device_type: DeviceType;
    device_protocol: DeviceProtocol;
    supplier: string;
    workstation: string;
    status: DeviceStatus;
    sample_type: string;
    technical_link?: TechnicalLink;
}

// ==== Form Data / Props ====
export interface DeviceFormData {
    device_code: string;
    device_name: string;
    supplier: string;
    status: number;
    sample_type: string;
    workstation: string;
    connection_type: DeviceProtocol;
    technical_link: TechnicalLink;
}

export interface ConnectionFormProps {
    connectionType: DeviceProtocol;
    deviceData: DeviceData | null;
    onTechnicalLinkChange: (type: 'tcp_client' | 'tcp_server' | 'serial', field: string, value: string) => void;
    validationErrors: any;
    submitted: boolean;
}

export interface DeviceInfoFormProps {
    deviceData: DeviceData | null;
    onInputChange: (field: keyof DeviceData, value: any) => void;
    workstations: { label: string; value: string }[];
    selectedWorkstation: string;
    setSelectedWorkstation: (value: string) => void;
    sampleTypes: { label: string; value: string }[];
    selectedSampleType: string;
    setSelectedSampleType: (value: string) => void;
    connectionType: DeviceProtocol;
    setConnectionType: (value: DeviceProtocol) => void;
    validationErrors: any;
    submitted: boolean;
    loading: boolean;
}

export interface UseDeviceFormReturn {
    deviceData: DeviceData | null;
    setDeviceData: (data: DeviceData | null) => void;
    loading: boolean;
    workstations: { label: string; value: string }[];
    selectedWorkstation: string;
    setSelectedWorkstation: (value: string) => void;
    sampleTypes: { label: string; value: string }[];
    selectedSampleType: string;
    setSelectedSampleType: (value: string) => void;
    connectionType: DeviceProtocol;
    setConnectionType: (value: DeviceProtocol) => void;
    validationErrors: any;
    submitted: boolean;
    handleInputChange: (field: keyof DeviceData, value: any) => void;
    handleTechnicalLinkChange: (type: 'tcp_client' | 'tcp_server' | 'serial', field: string, value: string) => void;
    handleUpdateDevice: () => Promise<void>;
    validate: (data: any) => any;
}

// ==== Thống kê / Query ====
export interface DeviceUsageStats {
    device_code: string;
    device_name: string;
    count: number;
    success_rate?: number;
    average_time?: number;
    last_used?: string;
    groupBy?: string;
    date?: string;
}

export interface DeviceUsageStatsResponse {
    success: boolean;
    data: DeviceUsageStats[];
    message?: string;
}

export interface DeviceQueryParams {
    search?: string;
    sort?: string[];
    page?: number;
    limit?: number;
    sample_type?: string;
    supplier?: string;
    status?: DeviceStatus;
    device_status?: number;
}

export interface Props {
    devices: DeviceData[];
    loading: boolean;
    totalRecords: number;
    lazyParams: LazyParams;

    searchValue: string;
    setSearchValue: (value: string) => void;
    handleSearch: () => void;
    handleResetFilters: () => void;

    selectedSampleType: any;
    setSelectedSampleType: (value: string) => void;
    sampleTypeOptions: { label: string; value: string }[];

    selectedStatus: any;
    setSelectedStatus: (value: any) => void;
    statusOptions: { label: string; value: any }[];

    onPage: (e: DataTablePageEvent) => void;
    onSort: (e: DataTableSortEvent) => void;

    actionHandlers: {
        onEdit: (row: DeviceData) => void;
        onConfig: (row: DeviceData) => void;
        onDisconnect: (row: DeviceData) => void;
        onConnect: (row: DeviceData) => void;
        onActivate: (row: DeviceData) => void;
        onDelete: (row: DeviceData) => void;
    };
}