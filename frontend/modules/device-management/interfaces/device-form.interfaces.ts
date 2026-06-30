import { DeviceProtocol } from '@/modules/device-management/enums/device.enum';

// Generic select option
export interface SelectOption<T = string> {
    label: string;
    value: T;
}

// Draft versions of technical link parameters used during form editing (fields optional until validated)
export interface EditableTcpParameters {
    ip_address?: string;
    port?: string;
}
export interface EditableSerialParameters {
    port?: string;
    baud_rate?: string;
    parity?: string;
    data_bits?: string;
    stop_bits?: string;
}
export interface TechnicalLinkDraft {
    tcp_client?: EditableTcpParameters;
    tcp_server?: EditableTcpParameters;
    serial?: EditableSerialParameters;
}

// Pipeline (multi-step add device) form state
export interface DevicePipelineFormState {
    device_code: string;
    device_name: string;
    supplier: string;
    sample_type: string;            // selected sample type id
    sample_type_code: string;
    sample_type_name: string;
    workstation: string;            // selected workstation id
    technical_link: TechnicalLinkDraft; // draft version while editing
}

export type UpdatePipelineField = (field: keyof DevicePipelineFormState, value: any) => void;

export type TechnicalLinkChangeHandler = (type: 'tcp_client' | 'tcp_server' | 'serial', field: string, value: string) => void;

export interface DeviceInfoStepProps {
    formData: DevicePipelineFormState;
    updateField: UpdatePipelineField;
    connectionType: DeviceProtocol;
    setConnectionType: (val: DeviceProtocol) => void;
    workstations: SelectOption[];
    sampleTypes: SelectOption[];
    selectedWorkstation: string;
    setSelectedWorkstation: (v: string) => void;
    selectedSampleType: string;
    setSelectedSampleType: (v: string) => void;
    submitted: boolean;
    validationErrors: Record<string, string>;
    loading: boolean;
}

export interface ConnectionParametersStepProps {
    connectionType: DeviceProtocol;
    technicalLink: TechnicalLinkDraft;
    onTechnicalLinkChange: TechnicalLinkChangeHandler;
    submitted: boolean;
    validationErrors: Record<string, string>;
}

export interface ConfirmDeviceStepProps {
    formData: DevicePipelineFormState;
    connectionType: DeviceProtocol;
    technicalLink: TechnicalLinkDraft;
    workstations: SelectOption[];
    sampleTypes: SelectOption[];
    // Optional callback to inform parent that test-connection succeeded and device was created upstream
    onTestSuccess?: (response?: any) => void;
}
