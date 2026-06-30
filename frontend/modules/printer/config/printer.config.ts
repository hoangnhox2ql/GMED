export interface LabelDimensions {
  width: number;  // in millimeters
  height: number; // in millimeters
}

export interface PrinterConfig {
  name: string;
  model: string;
  dpi: number;
  labelWidth: number;
  labelHeight: number;
  maxLabelsPerRow: number;
  // Page dimensions
  pageWidth: number;
  pageHeight: number;
  // Label dimensions object
  labelDimensions: LabelDimensions;
  // Margins
  marginTop: number;
  marginRight: number;
  marginBottom: number;
  marginLeft: number;
  // Layout settings
  gapBetweenLabels: number;
  labelsPerRow: number;
  labelsPerCol: number;
  barcodeSettings: {
    width: number;
    height: number;
    fontSize: number;
    margin: number;
  };
  paperType: string;
  description: string;
}

// Cấu hình cho Xprinter XP-420B
export const xprinterXP420B: PrinterConfig = {
  name: 'Xprinter XP-420B',
  model: 'XP-420B',
  dpi: 203,
  labelWidth: 35, // mm
  labelHeight: 22, // mm
  maxLabelsPerRow: 2,
  pageWidth: 70, // mm
  pageHeight: 60, // mm
  labelDimensions: {
    width: 35,
    height: 22
  },
  marginTop: 5,
  marginRight: 5,
  marginBottom: 5,
  marginLeft: 5,
  gapBetweenLabels: 2,
  labelsPerRow: 2,
  labelsPerCol: 2,
  barcodeSettings: {
    width: 2,
    height: 40,
    fontSize: 20,
    margin: 0
  },
  paperType: 'Giấy in mã vạch Decal nhiệt',
  description: 'Máy in nhiệt 203 DPI, phù hợp cho in mã vạch 35x22mm'
};

// Cấu hình cho máy in A4 thông thường
export const a4Printer: PrinterConfig = {
  name: 'Máy in A4',
  model: 'A4',
  dpi: 300,
  labelWidth: 50, // mm
  labelHeight: 30, // mm
  maxLabelsPerRow: 4,
  pageWidth: 210, // mm (A4 width)
  pageHeight: 297, // mm (A4 height)
  labelDimensions: {
    width: 50,
    height: 30
  },
  marginTop: 10,
  marginRight: 10,
  marginBottom: 10,
  marginLeft: 10,
  gapBetweenLabels: 5,
  labelsPerRow: 4,
  labelsPerCol: 8,
  barcodeSettings: {
    width: 2,
    height: 20,
    fontSize: 12,
    margin: 5
  },
  paperType: 'Giấy A4',
  description: 'Máy in A4 thông thường, phù hợp cho in nhiều nhãn trên một trang'
};

// Cấu hình cho máy in Zebra
export const zebraPrinter: PrinterConfig = {
  name: 'Zebra ZD420',
  model: 'ZD420',
  dpi: 203,
  labelWidth: 50, // mm
  labelHeight: 25, // mm
  maxLabelsPerRow: 2,
  pageWidth: 100, // mm
  pageHeight: 50, // mm
  labelDimensions: {
    width: 50,
    height: 25
  },
  marginTop: 3,
  marginRight: 3,
  marginBottom: 3,
  marginLeft: 3,
  gapBetweenLabels: 1,
  labelsPerRow: 2,
  labelsPerCol: 1,
  barcodeSettings: {
    width: 1.5,
    height: 18,
    fontSize: 10,
    margin: 3
  },
  paperType: 'Giấy in mã vạch Zebra',
  description: 'Máy in Zebra chuyên dụng cho mã vạch'
};

// Danh sách tất cả các cấu hình máy in
export const availablePrinters: PrinterConfig[] = [
  xprinterXP420B,
  a4Printer,
  zebraPrinter
];

// Cấu hình mặc định
export const defaultPrinterConfig = xprinterXP420B;

// Hàm helper để lấy cấu hình máy in theo tên
export const getPrinterConfig = (printerName: string): PrinterConfig => {
  const config = availablePrinters.find(p => p.name === printerName);
  return config || defaultPrinterConfig;
};

// Hàm helper để chuyển đổi mm sang px dựa trên DPI
export const mmToPx = (mm: number, dpi: number): number => {
  return (mm * dpi) / 25.4;
};

// Hàm helper để chuyển đổi px sang mm dựa trên DPI
export const pxToMm = (px: number, dpi: number): number => {
  return (px * 25.4) / dpi;
}; 