import React from 'react';
import { Steps } from 'primereact/steps';
import GenericButton from '@/layout/components/GenericButton';
import DeviceInfoForm from './PipelineForm/DeviceInfoForm';
import ConnectionParametersForm from './PipelineForm/ConnectionParametersForm';
import ConfirmDeviceForm from './PipelineForm/ConfirmDeviceForm';
import { DevicePipelineFormState } from '@/modules/device-management/interfaces/device-form.interfaces';
import { useAddDevicePipeline } from '@/modules/device-management/hooks/useAddDevicePipeline';

// State and option types are managed within the useAddDevicePipeline hook
const AddDevicePipeline: React.FC = () => {
    const {
        steps,
        activeIndex,
        onStepSelect,
        handleNext,
        handleBack,
        handleCreate,
        formData,
        updateField,
        connectionType,
        handleSetConnectionType,
        workstations,
        sampleTypes,
        selectedWorkstation,
        handleSelectWorkstation,
        selectedSampleType,
        handleSelectSampleType,
        technicalLink,
        onTechnicalLinkChange,
        submittedStep1,
        submittedStep2,
        validationErrors,
        loadingOptions,
        creating,
        confirmFormData,
        onConfirmTestSuccess,
    } = useAddDevicePipeline();

    // Note: All state, validation and handlers are encapsulated in the hook above.

    // Render ---------------------------------------------------
    return (
        <>
            <Steps model={steps} activeIndex={activeIndex} onSelect={onStepSelect} readOnly={false} className="mb-4" />

            {/* Step Content */}
            <div>
                {activeIndex === 0 && (
                    <DeviceInfoForm
                        formData={formData}
                        updateField={(field, value) => updateField(field as keyof DevicePipelineFormState, value)}
                        connectionType={connectionType}
                        setConnectionType={handleSetConnectionType}
                        workstations={workstations}
                        sampleTypes={sampleTypes}
                        selectedWorkstation={selectedWorkstation}
                        setSelectedWorkstation={handleSelectWorkstation}
                        selectedSampleType={selectedSampleType}
                        setSelectedSampleType={handleSelectSampleType}
                        submitted={submittedStep1}
                        validationErrors={validationErrors}
                        loading={loadingOptions}
                    />
                )}
                {activeIndex === 1 && (
                    <ConnectionParametersForm
                        connectionType={connectionType}
                        technicalLink={technicalLink}
                        onTechnicalLinkChange={onTechnicalLinkChange}
                        submitted={submittedStep2}
                        validationErrors={validationErrors}
                    />
                )}
                {activeIndex === 2 && (
                    <ConfirmDeviceForm formData={confirmFormData} connectionType={connectionType} technicalLink={technicalLink} workstations={workstations} sampleTypes={sampleTypes} onTestSuccess={onConfirmTestSuccess} />
                )}
            </div>

            {/* Footer Buttons */}
            <div className="flex justify-content-end gap-4 mt-2">
                <GenericButton label="Quay lại" severity="secondary" className="p-button p-component" onClick={handleBack} disabled={activeIndex === 0 && creating} />
                {activeIndex < steps.length - 1 ? (
                    <GenericButton label="Tiếp tục" className="p-button p-component" onClick={handleNext} disabled={creating} />
                ) : (
                    <GenericButton label={creating ? 'Đang tạo...' : 'Xác nhận'} className="p-button p-component" onClick={handleCreate} disabled={creating} />
                )}
            </div>
        </>
    );
};

export default AddDevicePipeline;
