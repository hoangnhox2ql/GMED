import React, { memo, useEffect } from 'react';
import { InputText } from 'primereact/inputtext';
import { InputNumber } from 'primereact/inputnumber';
import { Dropdown } from 'primereact/dropdown';
import { DEVICE_FORM_LABELS, DEVICE_FORM_PLACEHOLDERS, DATABIT_OPTIONS, STOPBIT_OPTIONS, PARITY_OPTIONS } from '@/modules/device-management/constants/device.constant';
import { DeviceProtocol } from '@/modules/device-management/enums/device.enum';
import { ConnectionParametersStepProps } from '@/modules/device-management/interfaces/device-form.interfaces';

type Props = ConnectionParametersStepProps;

const ConnectionParametersForm: React.FC<Props> = ({ connectionType, technicalLink, onTechnicalLinkChange, submitted, validationErrors }) => {
  const tl = technicalLink || {};

  // Defaults for Serial: DataBits=8, StopBits=1 (One), Parity=None
  useEffect(() => {
    if (connectionType === DeviceProtocol.SERIAL) {
      const serial = tl?.serial || {};
      if (serial.data_bits === undefined || serial.data_bits === '') {
        onTechnicalLinkChange('serial', 'data_bits', '8');
      }
      if (serial.stop_bits === undefined || serial.stop_bits === '') {
        onTechnicalLinkChange('serial', 'stop_bits', '1');
      }
      if (serial.parity === undefined || serial.parity === '') {
        onTechnicalLinkChange('serial', 'parity', '0');
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connectionType]);

  const renderTcp = (type: 'tcp_client' | 'tcp_server') => (
    <>
      <div className="field col-6">
        <label className="mb-2 font-medium block">{DEVICE_FORM_LABELS.IP_ADDRESS} <span style={{color:'red'}}>*</span></label>
        <InputText
          className={`w-full ${submitted && validationErrors[`technical_link.${type}.ip_address`] ? 'p-invalid' : ''}`}
          value={tl?.[type]?.ip_address || ''}
          onChange={(e) => onTechnicalLinkChange(type, 'ip_address', (e.target as HTMLInputElement).value)}
          placeholder={DEVICE_FORM_PLACEHOLDERS.IP_ADDRESS}
        />
        {submitted && validationErrors[`technical_link.${type}.ip_address`] && <small className="p-error">{validationErrors[`technical_link.${type}.ip_address`]}</small>}
      </div>
      <div className="field col-6">
        <label className="mb-2 font-medium block">{DEVICE_FORM_LABELS.PORT} <span style={{color:'red'}}>*</span></label>
        <InputNumber
          className={`w-full ${submitted && validationErrors[`technical_link.${type}.port`] ? 'p-invalid' : ''}`}
          value={tl?.[type]?.port !== undefined && tl?.[type]?.port !== '' ? Number(tl?.[type]?.port) : null}
          onValueChange={(e) => onTechnicalLinkChange(type, 'port', e.value !== null && e.value !== undefined ? String(e.value) : '')}
          placeholder={DEVICE_FORM_PLACEHOLDERS.PORT}
          min={1}
          max={65535}
          useGrouping={false}
          showButtons
        />
        {submitted && validationErrors[`technical_link.${type}.port`] && <small className="p-error">{validationErrors[`technical_link.${type}.port`]}</small>}
      </div>
    </>
  );

  const renderSerial = () => (
    <>
      <div className="field col-6 mb-2">
        <label className="mb-2 font-medium block">{DEVICE_FORM_LABELS.PORT} <span style={{color:'red'}}>*</span></label>
        <InputText
          className={`w-full ${submitted && validationErrors['technical_link.serial.port'] ? 'p-invalid' : ''}`}
          value={tl?.serial?.port || ''}
          onChange={(e) => onTechnicalLinkChange('serial', 'port', e.target.value)}
          placeholder={DEVICE_FORM_PLACEHOLDERS.PORT}
        />
        {submitted && validationErrors['technical_link.serial.port'] && <small className="p-error">{validationErrors['technical_link.serial.port']}</small>}
      </div>
      <div className="field col-6 mb-2">
        {/* Chỉ nhập số */}
        <label className="mb-2 font-medium block">{DEVICE_FORM_LABELS.BAUD_RATE} <span style={{color:'red'}}>*</span></label>
        <InputNumber
          className={`w-full ${submitted && validationErrors['technical_link.serial.baud_rate'] ? 'p-invalid' : ''}`}
          value={tl?.serial?.baud_rate !== undefined && tl?.serial?.baud_rate !== '' ? Number(tl?.serial?.baud_rate) : null}
          onValueChange={(e) => onTechnicalLinkChange('serial', 'baud_rate', e.value !== null && e.value !== undefined ? String(e.value) : '')}
          placeholder={DEVICE_FORM_PLACEHOLDERS.BAUD_RATE}
          min={1}
          useGrouping={false}
          showButtons
        />
        {submitted && validationErrors['technical_link.serial.baud_rate'] && <small className="p-error">{validationErrors['technical_link.serial.baud_rate']}</small>}
      </div>
      {/* Để mặc định Parity=None(0); Databits=8; Stopbits=One(1) */}
      <div className="field col-4 mb-2">
        <label className="mb-2 font-medium block">{DEVICE_FORM_LABELS.PARITY} <span style={{color:'red'}}>*</span></label>
        <Dropdown
          className={`w-full ${submitted && validationErrors['technical_link.serial.parity'] ? 'p-invalid' : ''}`}
          options={PARITY_OPTIONS}
          optionLabel="label"
          optionValue="value"
          value={tl?.serial?.parity ?? '0'}
          onChange={(e) => onTechnicalLinkChange('serial', 'parity', e.value)}
          placeholder={DEVICE_FORM_PLACEHOLDERS.PARITY}
        />
        {submitted && validationErrors['technical_link.serial.parity'] && <small className="p-error">{validationErrors['technical_link.serial.parity']}</small>}
      </div>
      <div className="field col-4 mb-2">
        <label className="mb-2 font-medium block">{DEVICE_FORM_LABELS.DATA_BITS} <span style={{color:'red'}}>*</span></label>
        <Dropdown
          className={`w-full ${submitted && validationErrors['technical_link.serial.data_bits'] ? 'p-invalid' : ''}`}
          options={DATABIT_OPTIONS}
          optionLabel="label"
          optionValue="value"
          value={tl?.serial?.data_bits ?? '8'}
          onChange={(e) => onTechnicalLinkChange('serial', 'data_bits', e.value)}
          placeholder={DEVICE_FORM_PLACEHOLDERS.DATA_BITS}
        />
        {submitted && validationErrors['technical_link.serial.data_bits'] && <small className="p-error">{validationErrors['technical_link.serial.data_bits']}</small>}
      </div>
      <div className="field col-4 mb-2">
        <label className="mb-2 font-medium block">{DEVICE_FORM_LABELS.STOP_BITS} <span style={{color:'red'}}>*</span></label>
        <Dropdown
          className={`w-full ${submitted && validationErrors['technical_link.serial.stop_bits'] ? 'p-invalid' : ''}`}
          options={STOPBIT_OPTIONS}
          optionLabel="label"
          optionValue="value"
          value={tl?.serial?.stop_bits ?? '1'}
          onChange={(e) => onTechnicalLinkChange('serial', 'stop_bits', e.value)}
          placeholder={DEVICE_FORM_PLACEHOLDERS.STOP_BITS}
        />
        {submitted && validationErrors['technical_link.serial.stop_bits'] && <small className="p-error">{validationErrors['technical_link.serial.stop_bits']}</small>}
      </div>
    </>
  );

  return (
    <div className="card" style={{width:'50%', minWidth:'300px', margin:'0 auto', border:'none', padding:0}}>
      <div style={{ backgroundColor: '#A2D2F8', padding: '10px', borderTopLeftRadius: '8px', borderTopRightRadius: '8px', fontSize: '1.5rem', fontWeight: '600', color: 'black' }}>
        <span>Cấu Hình Thông Số Kết Nối</span>
      </div>
      <div className="grid py-2">
        {connectionType === DeviceProtocol.TCP_CLIENT && renderTcp('tcp_client')}
        {connectionType === DeviceProtocol.TCP_SERVER && renderTcp('tcp_server')}
        {connectionType === DeviceProtocol.SERIAL && renderSerial()}
      </div>
    </div>
  );
};

export default memo(ConnectionParametersForm);
