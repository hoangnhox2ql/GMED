import React, { useState } from 'react';
import PrinterConfigManager from './PrinterConfigManager';
import { 
  PrinterConfig, 
  availablePrinters, 
  defaultPrinterConfig,
} from '../config/printer.config';
import '../styles/printer.scss';

// Sử dụng cấu hình mới
const thermalPrinter1Label = availablePrinters[0]; // Xprinter XP-420B
const thermalPrinter2Labels = availablePrinters[0]; // Xprinter XP-420B
const a4PrinterMultiLabels = availablePrinters[1]; // Máy in A4

const BarcodeGenerator: React.FC = () => {
  const [printerConfig, setPrinterConfig] = useState<PrinterConfig>(defaultPrinterConfig);
  
  // Hàm chọn cấu hình máy in
  const handlePrinterConfigChange = (configType: string) => {
    switch (configType) {
      case '1-label':
        setPrinterConfig(thermalPrinter1Label);
        break;
      case '2-labels':
        setPrinterConfig(thermalPrinter2Labels);
        break;
      case 'a4':
        setPrinterConfig(a4PrinterMultiLabels);
        break;
      default:
        setPrinterConfig(defaultPrinterConfig);
    }
  };

  return (
    <div className="barcode-generator">
      <PrinterConfigManager config={printerConfig} />
      
      {/* Thêm dropdown chọn cấu hình máy in */}
      <div className="form-group">
        <label htmlFor="printerConfig">Cấu hình máy in:</label>
        <select
          id="printerConfig"
          onChange={(e) => handlePrinterConfigChange(e.target.value)}
          className="form-control"
        >
          <option value="2-labels">Máy in nhiệt (2 tem)</option>
          <option value="1-label">Máy in nhiệt (1 tem)</option>
          <option value="a4">Giấy A4 (nhiều tem)</option>
        </select>
      </div>
    </div>
  );
};

export default BarcodeGenerator; 