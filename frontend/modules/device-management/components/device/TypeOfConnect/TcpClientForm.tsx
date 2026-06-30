'use client';

import { InputText } from 'primereact/inputtext';
import { Checkbox } from 'primereact/checkbox';
import React, { useState, forwardRef, useImperativeHandle } from 'react';
import { z } from 'zod';

const formSchema = z.object({
  ip: z.string().min(1, "Địa chỉ IP là bắt buộc"),
  port: z.string().min(1, "Port là bắt buộc"),
  status: z.boolean().optional(),
});

type TcpClientFormData = z.infer<typeof formSchema>;

const TcpClientForm = forwardRef<{
  validateForm: () => boolean;
  formData: TcpClientFormData;
  setInitialData: (data: TcpClientFormData) => void;
}>((_, ref) => {
  const [formData, setFormData] = useState<TcpClientFormData>({
    ip: '',
    port: '',
    status: true
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState<boolean>(false);

  const handleInputChange = <K extends keyof TcpClientFormData>(key: K, value: TcpClientFormData[K]) => {
    setFormData({ ...formData, [key]: value });
    if (errors[key]) {
      const updatedErrors = { ...errors };
      delete updatedErrors[key];
      setErrors(updatedErrors);
    }
  };

  const handleCheckboxChange = (checked: boolean) => {
    setFormData({ ...formData, status: checked });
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
      localStorage.setItem('tcpClientFormData', JSON.stringify(result.data));
    }

    setErrors({});
    return true;
  };

  useImperativeHandle(ref, () => ({
    validateForm,
    formData,
    setInitialData: (data: TcpClientFormData) => {
      setFormData({
        ip: data?.ip || '',
        port: data?.port || '',
        status: data?.status !== undefined ? data.status : true
      });
      setErrors({});
      setSubmitted(false);
    },
  }));

  return (
    <div className="p-fluid" style={{ position: 'relative', minHeight: '40vh' }}>
      <div className="formgrid grid">
        <div className="p-3">
          <h3 style={{ marginBottom: '15px' }}>Cấu hình thông số kết nối</h3>
          <div className="formgrid grid">
            <div className="field col-12">
              <label htmlFor="ip">Địa chỉ IP <span style={{ color: 'red' }}>*</span></label>
              <InputText
                id="ip"
                value={formData.ip}
                onChange={(e) => handleInputChange('ip', e.target.value)}
                className={submitted && errors.ip ? 'p-invalid' : ''}
              />
              {submitted && errors.ip && <small className="p-error">{errors.ip}</small>}
            </div>
            <div className="field col-12">
              <label htmlFor="port">PORT <span style={{ color: 'red' }}>*</span></label>
              <InputText
                id="port"
                value={formData.port}
                onChange={(e) => handleInputChange('port', e.target.value)}
                className={submitted && errors.port ? 'p-invalid' : ''}
              />
              {submitted && errors.port && <small className="p-error">{errors.port}</small>}
            </div>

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

export default TcpClientForm;
