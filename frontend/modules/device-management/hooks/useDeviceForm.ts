import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/config/queryKeys';
import { showSuccess, showWarn, showError } from '@/modules/admin/api/globalToast';
import { DeviceProtocol } from '@/modules/device-management/enums/device.enum';
import { GetDeviceById, updateDevice, ConnectDevice } from '@/modules/device-management/services/DeviceService';
import { useWorkstationOptions } from '@/modules/device-management/hooks/useWorkstationOptions';
import { useSampleTypeOptions } from '@/modules/sample-type/hooks/useSampleTypeOptions';
import { DeviceData, UseDeviceFormReturn } from '../types/device.types';
import { TOAST_MESSAGES } from '../constants/device.constant';
import { validateDeviceForm } from '../validation/device.validation';
import { normalizeDeviceData, getConnectionTypeFromDeviceData, getWorkstationIdFromDeviceData, getSampleTypeIdFromDeviceData, prepareUpdateData, shouldConnectDevice, formatWorkstationOptions, formatSampleTypeOptions } from '../utils/device.utils';

export const useDeviceForm = (deviceId: string | null): UseDeviceFormReturn => {
    const router = useRouter();
    const queryClient = useQueryClient();

    // State for device data
    const [deviceData, setDeviceData] = useState<DeviceData | null>(null);
    const [detailLoading, setDetailLoading] = useState<boolean>(true);

    // Workstation and sample type options (shared TanStack Query option hooks)
    const wsQuery = useWorkstationOptions();
    const stQuery = useSampleTypeOptions();
    const workstations = formatWorkstationOptions(wsQuery.data?.data ?? []);
    const sampleTypes = formatSampleTypeOptions(stQuery.data?.data ?? []);

    const [selectedWorkstation, setSelectedWorkstation] = useState<string>('');
    const [selectedSampleType, setSelectedSampleType] = useState<string>('');

    // Preserve prior `loading` meaning: options-loading OR device-detail-loading.
    const loading = wsQuery.isLoading || stQuery.isLoading || detailLoading;

    // State for connection type
    const [connectionType, setConnectionType] = useState<DeviceProtocol>(DeviceProtocol.TCP_CLIENT);

    // State for validation
    const [validationErrors, setValidationErrors] = useState<any>({});
    const [submitted, setSubmitted] = useState<boolean>(false);

    // Preserve prior toast-on-error UX for the option fetches (v5 has no onError).
    useEffect(() => {
        if (wsQuery.error) {
            console.error('Error fetching workstations:', wsQuery.error);
        }
    }, [wsQuery.error]);

    useEffect(() => {
        if (stQuery.error) {
            console.error('Error fetching sample types:', stQuery.error);
        }
    }, [stQuery.error]);

    // Fetch device data when component mounts
    useEffect(() => {
        const fetchDeviceData = async () => {
            if (!deviceId) {
                showError(TOAST_MESSAGES.ERROR.DEVICE_ID_NOT_FOUND, 'Lỗi');
                setDetailLoading(false);
                return;
            }

            try {
                const response = await GetDeviceById(deviceId);
                if (response.success && response.data) {
                    const normalizedData = normalizeDeviceData(response.data);
                    setDeviceData(normalizedData);

                    // Set connection type based on device data
                    const detectedConnectionType = getConnectionTypeFromDeviceData(normalizedData);
                    setConnectionType(detectedConnectionType);

                    // Set selected workstation and sample type
                    const workstationId = getWorkstationIdFromDeviceData(normalizedData);
                    if (workstationId) {
                        setSelectedWorkstation(workstationId);
                    }

                    const sampleTypeId = getSampleTypeIdFromDeviceData(normalizedData);
                    if (sampleTypeId) {
                        setSelectedSampleType(sampleTypeId);
                    }
                }
            } catch (error) {
                console.error('Error fetching device:', error);
            } finally {
                setDetailLoading(false);
            }
        };

        fetchDeviceData();
    }, [deviceId]);

    const handleInputChange = (field: keyof DeviceData, value: any) => {
        if (!deviceData) return;
        setDeviceData({
            ...deviceData,
            [field]: value
        });
    };

    const handleTechnicalLinkChange = (type: 'tcp_client' | 'tcp_server' | 'serial', field: string, value: string) => {
        if (!deviceData) return;
        const updatedTechnicalLink = {
            ...(deviceData.technical_link || {}),
            [type]: {
                ...(deviceData.technical_link?.[type] || {}),
                [field]: value
            }
        };
        setDeviceData({
            ...deviceData,
            technical_link: updatedTechnicalLink
        });
    };

    const validate = (data: any) => {
        const result = validateDeviceForm(data, selectedSampleType, selectedWorkstation, connectionType);
        return result.errors;
    };

    // Map validation error keys to human-friendly Vietnamese labels
    const mapFieldKeyToLabel = (key: string): string => {
        const exact: Record<string, string> = {
            device_code: 'Mã thiết bị',
            device_name: 'Tên thiết bị',
            sample_type: 'Loại mẫu',
            sample_type_code: 'Mã loại mẫu',
            sample_type_name: 'Tên loại mẫu',
            workstation: 'Máy trạm',
            device_protocol: 'Kiểu kết nối',
            'technical_link.tcp_client.ip_address': 'IP (TCP Client)',
            'technical_link.tcp_client.port': 'Port (TCP Client)',
            'technical_link.tcp_server.ip_address': 'IP (TCP Server)',
            'technical_link.tcp_server.port': 'Port (TCP Server)',
            'technical_link.serial.port': 'Cổng (Serial)',
            'technical_link.serial.baud_rate': 'Baud rate (Serial)',
            'technical_link.serial.parity': 'Parity (Serial)',
            'technical_link.serial.data_bits': 'Data bits (Serial)',
            'technical_link.serial.stop_bits': 'Stop bits (Serial)'
        };

        if (exact[key]) return exact[key];

        // Fallback: infer by prefix
        if (key.startsWith('technical_link.tcp_client.')) {
            return `${key.split('.').pop() || 'Trường'} (TCP Client)`;
        }
        if (key.startsWith('technical_link.tcp_server.')) {
            return `${key.split('.').pop() || 'Trường'} (TCP Server)`;
        }
        if (key.startsWith('technical_link.serial.')) {
            return `${key.split('.').pop() || 'Trường'} (Serial)`;
        }
        return key;
    };

    const formatValidationErrors = (errors: Record<string, string>): string => {
        const items = Object.entries(errors).map(([key, message]) => {
            const label = mapFieldKeyToLabel(key);
            // If message already includes context, keep it; otherwise show a generic "bắt buộc"
            return `${label}: ${message || 'bắt buộc'}`;
        });
        // Join with commas to fit in Toast detail
        return items.join(', ');
    };

    const handleUpdateDevice = async () => {
        // Debug: ensure handler is invoked
        console.log("handleUpdateDevice clicked", { deviceId, hasData: !!deviceData });

        if (!deviceId || !deviceData) {
            showError(TOAST_MESSAGES.ERROR.DEVICE_INFO_NOT_FOUND, 'Lỗi');
            return;
        }

        setSubmitted(true);
        const errors = validate(deviceData);
        setValidationErrors(errors);

        if (Object.keys(errors).length > 0) {
            // Notify user what is missing/invalid
            const details = formatValidationErrors(errors);
            showWarn(details, 'Thiếu thông tin', { life: 4000 });
            return;
        }

        // Save previous status for connection check
        const prevStatus = deviceData.status;

        const updateData = prepareUpdateData(deviceData, connectionType, selectedSampleType, selectedWorkstation);

        try {
            const response = await updateDevice(deviceId, updateData);

            if (response.success) {
            queryClient.invalidateQueries({ queryKey: queryKeys.devices.all });
            showSuccess(TOAST_MESSAGES.SUCCESS.DEVICE_UPDATED, 'Thành công');

            // Only call ConnectDevice if status changed to active
            if (shouldConnectDevice(prevStatus, deviceData.status)) {
                try {
                    const connectResponse = await ConnectDevice(deviceId);
                    if (connectResponse.success) {
                        showSuccess(connectResponse.message || TOAST_MESSAGES.SUCCESS.DEVICE_CONNECTED, 'Thành công');
                    } else {
                        showWarn(connectResponse.message || TOAST_MESSAGES.WARNING.DEVICE_CONNECT_WARNING, 'Cảnh báo');
                    }
                } catch (error) {
                    console.error('Error connecting device:', error);
                }
            }

            // Refresh device data after update
            try {
                const refreshedData = await GetDeviceById(deviceId);
                if (refreshedData.success && refreshedData.data) {
                    const normalizedData = normalizeDeviceData(refreshedData.data);
                    setDeviceData(normalizedData);
                }
            } catch (error) {
                console.error('Error refreshing device data:', error);
            }

                router.push('/device_managements/list-device');
            }
        } catch (error: any) {
            console.error('Error updating device:', error);
        }
    };

    return {
        deviceData,
        setDeviceData,
        loading,
        workstations,
        selectedWorkstation,
        setSelectedWorkstation,
        sampleTypes,
        selectedSampleType,
        setSelectedSampleType,
        connectionType,
        setConnectionType,
        validationErrors,
        submitted,
        handleInputChange,
        handleTechnicalLinkChange,
        handleUpdateDevice,
        validate
    };
};
