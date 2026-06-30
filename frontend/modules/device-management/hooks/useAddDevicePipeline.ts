import { useCallback, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/config/queryKeys';
import { DeviceProtocol, DeviceStatus, DeviceType } from '@/modules/device-management/enums/device.enum';
import { API_ENDPOINTS, FIELD_FRIENDLY_NAMES, GENERIC_REQUIRED_LABEL } from '@/modules/device-management/constants/device.constant';
import { useSampleTypeOptions } from '@/modules/sample-type/hooks/useSampleTypeOptions';
import { useWorkstationOptions } from '@/modules/device-management/hooks/useWorkstationOptions';
import { validateDeviceForm } from '@/modules/device-management/validation/device.validation';
import { CreateDevice } from '@/modules/device-management/services/DeviceService';
import { showSuccess, showWarn, showError } from '@/modules/admin/api/globalToast';
import { DevicePipelineFormState, SelectOption, TechnicalLinkDraft, TechnicalLinkChangeHandler, UpdatePipelineField } from '@/modules/device-management/interfaces/device-form.interfaces';

interface SampleTypeOption extends SelectOption {
  _id: string;
  sample_type_code: string;
  type_name: string;
  sample_type_name?: string;
}
interface WorkstationOption extends SelectOption {
  _id: string;
  name: string;
}

const initialState: DevicePipelineFormState = {
  device_code: '',
  device_name: '',
  supplier: '',
  sample_type: '',
  sample_type_code: '',
  sample_type_name: '',
  workstation: '',
  technical_link: {}
};

export const useAddDevicePipeline = () => {
  const router = useRouter();
  const queryClient = useQueryClient();

  // Steps
  const steps = useMemo(() => [{ label: 'Thông tin thiết bị' }, { label: 'Cấu hình thông số' }, { label: 'Xác nhận' }], []);
  const [activeIndex, setActiveIndex] = useState(0);

  // Data state
  const [formData, setFormData] = useState<DevicePipelineFormState>(initialState);
  const [connectionType, setConnectionType] = useState<DeviceProtocol>(DeviceProtocol.SERIAL);
  const [technicalLink, setTechnicalLink] = useState<TechnicalLinkDraft>({});

  // Options (shared TanStack Query option hooks)
  const wsQuery = useWorkstationOptions();
  const stQuery = useSampleTypeOptions();
  const workstations: WorkstationOption[] = (wsQuery.data?.data ?? []).map((w: any) => ({ ...w, label: w.name, value: w._id }));
  const sampleTypes: SampleTypeOption[] = (stQuery.data?.data ?? []).map((s: any) => ({
    ...s,
    label: s.type_name || s.sample_type_name || s.sample_type_code,
    value: s._id,
    sample_type_name: s.sample_type_name || s.type_name || ''
  }));
  const loadingOptions = wsQuery.isLoading || stQuery.isLoading;

  // Selection
  const [selectedWorkstation, setSelectedWorkstation] = useState<string>('');
  const [selectedSampleType, setSelectedSampleType] = useState<string>('');

  // UI / Validation
  const [submittedStep1, setSubmittedStep1] = useState(false);
  const [submittedStep2, setSubmittedStep2] = useState(false);
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [creating, setCreating] = useState(false);
  const [createdViaTest, setCreatedViaTest] = useState<boolean>(false);

  // Option-fetch errors are surfaced globally by the axios interceptor.

  const mergeFormAndSelections = useCallback(() => {
    const sample = sampleTypes.find((s) => s._id === selectedSampleType);
    return {
      ...formData,
      sample_type: selectedSampleType,
      sample_type_code: sample?.sample_type_code || '',
      sample_type_name: sample?.sample_type_name || sample?.type_name || '',
      workstation: selectedWorkstation,
      technical_link: technicalLink
    } as any;
  }, [formData, selectedSampleType, selectedWorkstation, technicalLink, sampleTypes]);

  const getFriendlyFieldName = (key: string) => {
    if (!key) return GENERIC_REQUIRED_LABEL;
    // If exact key exists
    if (FIELD_FRIENDLY_NAMES[key]) return FIELD_FRIENDLY_NAMES[key];
    // Try last segment (for dotted paths)
    const parts = key.split('.');
    const last = parts[parts.length - 1];
    return FIELD_FRIENDLY_NAMES[last] || GENERIC_REQUIRED_LABEL;
  };

  const validateCurrent = (step: number) => {
    const dataForValidate = mergeFormAndSelections();
    const result = validateDeviceForm(dataForValidate, dataForValidate.sample_type, dataForValidate.workstation, connectionType);
    let errors: Record<string, string> = result.errors || {};

    if (step === 0) {
      errors = Object.fromEntries(
        Object.entries(errors).filter(([key]) => key === 'device_code' || key === 'device_name' || key === 'sample_type' || key === 'workstation' || key === 'device_protocol')
      );
    } else if (step === 1) {
      errors = Object.fromEntries(Object.entries(errors).filter(([key]) => key.startsWith('technical_link.')));
    }
    setValidationErrors(errors);
    return { isValid: Object.keys(errors).length === 0, errors };
  };

  const clearError = useCallback((key: string) => {
    setValidationErrors((prev) => {
      if (!prev[key]) return prev;
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
  }, []);

  // Selection handlers
  const handleSelectSampleType = (val: string) => {
    setSelectedSampleType(val);
    clearError('sample_type');
  };
  const handleSelectWorkstation = (val: string) => {
    setSelectedWorkstation(val);
    clearError('workstation');
  };
  const handleSetConnectionType = (val: DeviceProtocol) => {
    setConnectionType(val);
    clearError('device_protocol');
  };

  // Field change helpers
  const updateField: UpdatePipelineField = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (validationErrors[field]) clearError(field);
  };

  const onTechnicalLinkChange: TechnicalLinkChangeHandler = (type, field, value) => {
    setTechnicalLink((prev) => ({
      ...prev,
      [type]: {
        ...(prev as any)[type],
        [field]: value
      }
    }));
    const key = `technical_link.${type}.${field}`;
    if (validationErrors[key]) clearError(key);
  };

  // Navigation handlers
  const onStepSelect = (e: any) => {
    const idx = e.index as number;
    if (idx <= activeIndex) setActiveIndex(idx);
  };

  const handleNext = () => {
    if (activeIndex === 0) {
      setSubmittedStep1(true);
      const { isValid, errors } = validateCurrent(0);
      if (!isValid) {
        const firstKey = Object.keys(errors)[0];
        const friendly = getFriendlyFieldName(firstKey);
        showWarn(`Vui lòng kiểm tra: ${friendly}.`, 'Thiếu thông tin', { life: 2500 });
        return;
      }
    }
    if (activeIndex === 1) {
      setSubmittedStep2(true);
      const { isValid, errors } = validateCurrent(1);
      if (!isValid) {
        const firstKey = Object.keys(errors)[0];
        const friendly = getFriendlyFieldName(firstKey);
        showWarn(`Vui lòng kiểm tra: ${friendly}.`, 'Thiếu thông tin', { life: 2500 });
        return;
      }
    }
    setActiveIndex((i) => Math.min(i + 1, steps.length - 1));
  };

  const handleBack = () => {
    if (activeIndex === 0) {
      router.push(API_ENDPOINTS.LIST_DEVICE);
      return;
    }
    setActiveIndex((i) => Math.max(i - 1, 0));
  };

  // Build technical_link from draft
  const buildTechnicalLink = () => {
    const tl = technicalLink || {};
    const prune = (obj: any) => {
      if (!obj) return undefined;
      const out: any = {};
      for (const [k, v] of Object.entries(obj)) {
        if (v !== undefined && v !== null && v !== '') out[k] = v;
      }
      return Object.keys(out).length ? out : undefined;
    };

    switch (connectionType) {
      case DeviceProtocol.SERIAL: {
        const s = (tl as any).serial || {};
        const serial = prune({
          port: s.port,
          baud_rate: s.baud_rate !== undefined && s.baud_rate !== '' ? Number(s.baud_rate) : undefined,
          parity: s.parity !== undefined && s.parity !== '' ? Number(s.parity) : undefined,
          data_bits: s.data_bits !== undefined && s.data_bits !== '' ? Number(s.data_bits) : undefined,
          stop_bits: s.stop_bits !== undefined && s.stop_bits !== '' ? Number(s.stop_bits) : undefined
        });
        return serial ? { serial } : undefined;
      }
      case DeviceProtocol.TCP_CLIENT: {
        const c = (tl as any).tcp_client || {};
        const tcp_client = prune({ ip_address: c.ip_address, port: c.port !== undefined && c.port !== '' ? Number(c.port) : undefined });
        return tcp_client ? { tcp_client } : undefined;
      }
      case DeviceProtocol.TCP_SERVER: {
        const s = (tl as any).tcp_server || {};
        const tcp_server = prune({ ip_address: s.ip_address, port: s.port !== undefined && s.port !== '' ? Number(s.port) : undefined });
        return tcp_server ? { tcp_server } : undefined;
      }
      default:
        return undefined;
    }
  };

  const handleCreate = async () => {
    setSubmittedStep1(true);
    setSubmittedStep2(true);
    const { isValid, errors } = validateCurrent(2);
    if (!isValid) {
      const firstKey = Object.keys(errors)[0];
      const friendly = getFriendlyFieldName(firstKey);
      showError(`Vui lòng kiểm tra lại: ${friendly}.`, 'Lỗi', { life: 2500 });
      return;
    }

    if (createdViaTest) {
      router.push(`${API_ENDPOINTS.LIST_DEVICE}?status=${DeviceStatus.CHECKING}&page=1&rows=10`);
      return;
    }

    const merged = mergeFormAndSelections();
    const payload = {
      device_code: merged.device_code,
      device_name: merged.device_name,
      device_type: DeviceType.LABO,
      device_protocol: connectionType,
      supplier: merged.supplier || '',
      workstation: merged.workstation,
      status: DeviceStatus.INACTIVE,
      sample_type: merged.sample_type,
      technical_link: buildTechnicalLink()
    };

    try {
      setCreating(true);
      const res = await CreateDevice(payload as any);
      if (res?.success) {
        queryClient.invalidateQueries({ queryKey: queryKeys.devices.all });
        showSuccess('Tạo thiết bị thành công', 'Thành công', { life: 3000 });
        router.push(API_ENDPOINTS.LIST_DEVICE);
      } else {
        showError(res?.message || 'Tạo thiết bị thất bại', 'Lỗi', { life: 3000 });
      }
    } catch {
      // API-error toast removed: the axios interceptor surfaces the backend message.
    } finally {
      setCreating(false);
    }
  };

  const confirmFormData = mergeFormAndSelections();

  const onConfirmTestSuccess = () => setCreatedViaTest(true);

  return {
    // UI
    steps,
    activeIndex,
    onStepSelect,
    handleNext,
    handleBack,
    handleCreate,

    // Data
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

    // Validation/UI state
    submittedStep1,
    submittedStep2,
    validationErrors,
    loadingOptions,
    creating,

    // Confirm step
    confirmFormData,
    onConfirmTestSuccess,
  };
};
