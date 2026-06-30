'use client';

import { InputText } from 'primereact/inputtext';
import { Checkbox } from 'primereact/checkbox';
import React, { useState, forwardRef, useImperativeHandle } from 'react';
import { z } from 'zod';

const formSchema = z.object({
  port: z.string().min(1, "Port là bắt buộc"),
  baud_rate: z.string().min(1, "Baud rate là bắt buộc"),
  parity: z.string().min(1, "Parity là bắt buộc"),
  data_bits: z.string().min(1, "Data bits là bắt buộc"),
  stop_bits: z.string().min(1, "Stop bits là bắt buộc"),
  status: z.boolean().optional(),
});

type SerialFormData = z.infer<typeof formSchema>;

const SerialForm = forwardRef<{
  validateForm: () => boolean;
  formData: SerialFormData;
  setInitialData: (data: SerialFormData) => void;
}>((_, ref) => {
  const [formData, setFormData] = useState<SerialFormData>({
    port: '',
    baud_rate: '',
    parity: '',
    data_bits: '',
    stop_bits: '',
    status: true,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState<boolean>(false);

  const handleInputChange = <K extends keyof SerialFormData>(key: K, value: SerialFormData[K]) => {
    setFormData(prev => ({ ...prev, [key]: value || '' }));
    if (errors[key]) {
      const updatedErrors = { ...errors };
      delete updatedErrors[key];
      setErrors(updatedErrors);
    }
  };

  const handleCheckboxChange = (checked: boolean) => {
    setFormData(prev => ({ ...prev, status: checked }));
  };

  const validateForm = () => {
    setSubmitted(true);
    const result = formSchema.safeParse(formData);
    if (!result.success) {
      const validationErrors = result.error.errors.reduce((acc, error) => {
        acc[error.path[0]] = error.message;
        return acc;
      }, {} as Record<string, string>);
      setErrors(validationErrors);
      return false;
    }

    if (typeof window !== 'undefined') {
      localStorage.setItem('serialFormData', JSON.stringify(result.data));
    }

    setErrors({});
    return true;
  };

  useImperativeHandle(ref, () => ({
    validateForm,
    formData,
    setInitialData: (data: SerialFormData) => {
      setFormData({
        port: data?.port || '',
        baud_rate: data?.baud_rate || '',
        parity: data?.parity || '',
        data_bits: data?.data_bits || '',
        stop_bits: data?.stop_bits || '',
        status: data?.status !== undefined ? data.status : true,
      });
      setErrors({});
      setSubmitted(false);
    },
  }));

  return (
    <div className="p-fluid" style={{ position: 'relative', minHeight: '40vh' }}>
      <div className="formgrid grid">
        <div className="p-3">
          <h3 style={{ marginBottom: '15px' }}>Cấu hình Serial</h3>
          <div className="formgrid grid">
            {[
              { key: 'port', label: 'PORT' },
              { key: 'baud_rate', label: 'BAUDRATE' },
              { key: 'parity', label: 'PARITY' },
              { key: 'data_bits', label: 'DATABITS' },
              { key: 'stop_bits', label: 'STOPBITS' }
            ].map(({ key, label }) => (
              <div key={key} className="field col-12">
                <label htmlFor={key}>{label} <span style={{ color: 'red' }}>*</span></label>
                <InputText
                  id={key}
                  value={formData[key as keyof SerialFormData] as string}
                  onChange={(e) =>
                    handleInputChange(key as keyof SerialFormData, e.target.value)
                  }
                  className={submitted && errors[key] ? 'p-invalid' : ''}
                />
                {submitted && errors[key] && <small className="p-error">{errors[key]}</small>}
              </div>
            ))}

            <div className="field col-12">
              <div className="flex align-items-center">
                <Checkbox
                  inputId="status"
                  checked={formData.status || false}
                  onChange={(e) => handleCheckboxChange(e.checked || false)}
                />
                <label htmlFor="status" className="ml-2">Kích hoạt hoạt động</label>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

export default SerialForm;
