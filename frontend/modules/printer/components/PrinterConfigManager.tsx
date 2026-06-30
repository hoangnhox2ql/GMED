import React, { useEffect } from 'react';
import { PrinterConfig, defaultPrinterConfig } from '../config/printer.config';

interface PrinterConfigManagerProps {
  config?: PrinterConfig;
}

export const PrinterConfigManager: React.FC<PrinterConfigManagerProps> = ({ 
  config = defaultPrinterConfig 
}) => {
  useEffect(() => {
    // Cập nhật CSS variables dựa trên cấu hình
    const root = document.documentElement;
    root.style.setProperty('--page-width', `${config.pageWidth}mm`);
    root.style.setProperty('--page-height', `${config.pageHeight}mm`);
    root.style.setProperty('--label-width', `${config.labelDimensions.width}mm`);
    root.style.setProperty('--label-height', `${config.labelDimensions.height}mm`);
    root.style.setProperty('--margin-top', `${config.marginTop}mm`);
    root.style.setProperty('--margin-right', `${config.marginRight}mm`);
    root.style.setProperty('--margin-bottom', `${config.marginBottom}mm`);
    root.style.setProperty('--margin-left', `${config.marginLeft}mm`);
    root.style.setProperty('--gap-between-labels', `${config.gapBetweenLabels}mm`);
    root.style.setProperty('--labels-per-row', `${config.labelsPerRow}`);
    root.style.setProperty('--labels-per-col', `${config.labelsPerCol}`);
  }, [config]);

  return null; // Component này không render gì cả
};

export default PrinterConfigManager; 