import React from 'react';
import { Checkbox } from "primereact/checkbox";
import { DeviceData } from '../../types/device.types';
import { DEVICE_FORM_LABELS } from '../../constants/device.constant';

interface DeviceActivationFormProps {
    deviceData: DeviceData | null;
    onInputChange: (field: keyof DeviceData, value: any) => void;
}

const DeviceActivationForm: React.FC<DeviceActivationFormProps> = ({
    deviceData,
    onInputChange
}) => {
    return (
        <div className="field-checkbox flex align-items-center mt-3">
            <Checkbox
                checked={deviceData?.status === 1}
                onChange={(e) => onInputChange('status', e.checked ? 1 : 2)}
                id="activate"
            />
            <label htmlFor="activate" className="ml-2">{DEVICE_FORM_LABELS.ACTIVATE}</label>
        </div>
    );
};

export default DeviceActivationForm; 