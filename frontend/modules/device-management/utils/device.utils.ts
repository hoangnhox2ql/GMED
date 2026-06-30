import { DeviceProtocol, DeviceStatus, DeviceType } from '@/modules/device-management/enums/device.enum';
import { DeviceData, Workstation, SampleType } from '../types/device.types';

/**
 * Normalize device data to ensure consistent data types
 */
export function normalizeDeviceData(data: any): DeviceData {
    // Convert workstation and sample_type from string to object if needed
    let workstation = data.workstation;
    if (workstation && typeof workstation === 'string') {
        workstation = { _id: workstation, name: workstation };
    }
    let sample_type = data.sample_type;
    if (sample_type && typeof sample_type === 'string') {
        sample_type = { _id: sample_type, type_name: data.sample_type_name || sample_type, sample_type_code: data.sample_type_code || '' };
    }
    // Convert technical_link fields to string if needed
    const technical_link = { ...data.technical_link };
    ['tcp_client', 'tcp_server'].forEach((type) => {
        if (technical_link[type]) {
            technical_link[type] = {
                ...technical_link[type],
                port: technical_link[type]?.port !== undefined && technical_link[type]?.port !== null ? technical_link[type].port.toString() : ''
            };
        }
    });
    if (technical_link.serial) {
        technical_link.serial = {
            ...technical_link.serial,
            baud_rate: technical_link.serial.baud_rate !== undefined && technical_link.serial.baud_rate !== null ? technical_link.serial.baud_rate.toString() : '',
            parity: technical_link.serial.parity !== undefined && technical_link.serial.parity !== null ? technical_link.serial.parity.toString() : '',
            data_bits: technical_link.serial.data_bits !== undefined && technical_link.serial.data_bits !== null ? technical_link.serial.data_bits.toString() : '',
            stop_bits: technical_link.serial.stop_bits !== undefined && technical_link.serial.stop_bits !== null ? technical_link.serial.stop_bits.toString() : ''
        };
    }
    return {
        ...data,
        workstation,
        sample_type,
        technical_link
    };
}

/**
 * Determine connection type from device data
 */
export function getConnectionTypeFromDeviceData(deviceData: DeviceData): DeviceProtocol {
    if (deviceData.technical_link) {
        if (deviceData.technical_link.tcp_client) {
            return DeviceProtocol.TCP_CLIENT;
        } else if (deviceData.technical_link.tcp_server) {
            return DeviceProtocol.TCP_SERVER;
        } else if (deviceData.technical_link.serial) {
            return DeviceProtocol.SERIAL;
        }
    }
    return DeviceProtocol.TCP_CLIENT; // Default
}

/**
 * Extract workstation ID from device data
 */
export function getWorkstationIdFromDeviceData(deviceData: DeviceData): string {
    if (deviceData.workstation && typeof deviceData.workstation === 'object') {
        const workstation = deviceData.workstation as unknown as Workstation;
        return workstation._id || '';
    }
    return '';
}

/**
 * Extract sample type ID from device data
 */
export function getSampleTypeIdFromDeviceData(deviceData: DeviceData): string {
    if (deviceData.sample_type && typeof deviceData.sample_type === 'object') {
        const sampleType = deviceData.sample_type as unknown as SampleType;
        return sampleType._id || '';
    }
    return '';
}

/**
 * Check if connection type should show IP and Port fields
 */
export function shouldShowIPPortFields(connectionType: DeviceProtocol): boolean {
    return connectionType === DeviceProtocol.TCP_CLIENT || connectionType === DeviceProtocol.TCP_SERVER;
}

/**
 * Prepare update data for API call
 */
export function prepareUpdateData(deviceData: DeviceData, connectionType: DeviceProtocol, selectedSampleType: string, selectedWorkstation: string) {
    const updateData = {
        device_code: deviceData.device_code,
        device_name: deviceData.device_name,
        supplier: deviceData.supplier,
        status: deviceData.status === 1 ? DeviceStatus.ACTIVE : DeviceStatus.INACTIVE,
        device_protocol: connectionType,
        sample_type: selectedSampleType,
        workstation: selectedWorkstation,
        technical_link: {} as any
    };

    if (connectionType === DeviceProtocol.TCP_CLIENT || connectionType === DeviceProtocol.TCP_SERVER) {
        updateData.technical_link = {
            [connectionType]: {
                ip_address: deviceData.technical_link?.[connectionType]?.ip_address || '',
                port: Number(deviceData.technical_link?.[connectionType]?.port) || 0
            }
        };
    } else if (connectionType === DeviceProtocol.SERIAL) {
        updateData.technical_link = {
            serial: {
                port: deviceData.technical_link?.serial?.port || '',
                baud_rate: Number(deviceData.technical_link?.serial?.baud_rate) || 0,
                parity: Number(deviceData.technical_link?.serial?.parity) || 0,
                data_bits: Number(deviceData.technical_link?.serial?.data_bits) || 0,
                stop_bits: Number(deviceData.technical_link?.serial?.stop_bits) || 0
            }
        };
    }

    return updateData;
}

/**
 * Check if device status changed to active
 */
export function shouldConnectDevice(prevStatus: number, currentStatus: number): boolean {
    return prevStatus !== 1 && currentStatus === 1;
}

/**
 * Format workstation options for dropdown
 */
export function formatWorkstationOptions(workstations: any[]): { label: string; value: string }[] {
    if (!Array.isArray(workstations)) return [];

    return workstations.map((workstation: { name: string; _id: string }) => ({
        label: workstation.name,
        value: workstation._id
    }));
}

/**
 * Format sample type options for dropdown
 */
export function formatSampleTypeOptions(sampleTypes: any[]): { label: string; value: string }[] {
    if (!Array.isArray(sampleTypes)) return [];

    return sampleTypes.map((sampleType: { type_name: string; _id: string; sample_type_code: string }) => ({
        label: `${sampleType.type_name} (${sampleType.sample_type_code})`,
        value: sampleType._id
    }));
}
