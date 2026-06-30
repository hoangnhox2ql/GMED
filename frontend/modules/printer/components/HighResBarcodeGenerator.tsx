import React, { useState, useEffect, useRef } from 'react';
import JsBarcode from 'jsbarcode';
import { useReactToPrint } from 'react-to-print';
import { SingleLabelPrint } from './SingleLabelPrint';
import { MultiLabelPrint } from './MultiLabelPrint';
import {
  PrinterConfig,
  availablePrinters,
  defaultPrinterConfig,
  getPrinterConfig,
  mmToPx
} from '../config/printer.config';
import '../styles/printer.scss';

const HighResBarcodeGenerator: React.FC = () => {
  // State cho cấu hình mã vạch
  const [barcodeData, setBarcodeData] = useState<string>('TC0000001');
  const [barcodeFormat, setBarcodeFormat] = useState<string>('CODE128');
  const [quantity, setQuantity] = useState<number>(2);
  const [displayValue, setDisplayValue] = useState<boolean>(true);
  const [selectedPrinter, setSelectedPrinter] = useState<PrinterConfig>(defaultPrinterConfig);
  const [status, setStatus] = useState<string>('');
  const [isPrintPreview, setIsPrintPreview] = useState<boolean>(false);
  const [showAdvanced, setShowAdvanced] = useState<boolean>(false);

  // Refs
  const previewRef = useRef<SVGSVGElement>(null);
  const printAreaRef = useRef<HTMLDivElement>(null);

  // Tối ưu hóa cấu hình cho máy in đã chọn
  const optimizeForPrinter = () => {
    const settings = selectedPrinter.barcodeSettings;
    setStatus(`Đã tối ưu cấu hình cho máy in ${selectedPrinter.name}`);
  };

  // Kiểm tra tương thích trình duyệt
  useEffect(() => {
    checkBrowserCompatibility();
  }, []);

  // Tạo mã vạch xem trước khi dữ liệu thay đổi
  useEffect(() => {
    if (previewRef.current && validateBarcodeData()) {
      try {
        const settings = selectedPrinter.barcodeSettings;
        JsBarcode(previewRef.current, barcodeData, {
          format: barcodeFormat,
          width: settings.width,
          height: settings.height,
          displayValue: displayValue,
          margin: settings.margin,
          fontSize: settings.fontSize,
          textMargin: 2,
          background: '#FFFFFF',
          lineColor: '#000000',
        });
      } catch (error: any) {
        setStatus(`Lỗi tạo mã vạch: ${error.message}`);
      }
    }
  }, [barcodeData, barcodeFormat, displayValue, selectedPrinter, isPrintPreview]);

  // Kiểm tra tương thích trình duyệt
  const checkBrowserCompatibility = (): boolean => {
    const issues: string[] = [];

    // Kiểm tra hỗ trợ SVG
    const svgSupport = document.implementation &&
      document.implementation.hasFeature("http://www.w3.org/TR/SVG11/feature#BasicStructure", "1.1");
    if (!svgSupport) {
      issues.push("Trình duyệt của bạn không hỗ trợ tốt SVG, điều này có thể ảnh hưởng đến chất lượng mã vạch.");
    }

    // Kiểm tra hỗ trợ in
    if (typeof window.print !== 'function') {
      issues.push("Trình duyệt của bạn có thể không hỗ trợ đầy đủ tính năng in.");
    }

    // Kiểm tra Canvas cho xuất hình ảnh
    const canvasSupport = !!document.createElement('canvas').getContext;
    if (!canvasSupport) {
      issues.push("Trình duyệt của bạn không hỗ trợ Canvas, tính năng xuất PNG sẽ không hoạt động.");
    }

    // Hiển thị cảnh báo nếu có vấn đề
    if (issues.length > 0) {
      setStatus(`Cảnh báo: ${issues.join(" ")}`);
      return false;
    }

    return true;
  };

  // Kiểm tra dữ liệu đầu vào
  const validateBarcodeData = (): boolean => {
    if (!barcodeData) {
      setStatus('Vui lòng nhập dữ liệu mã vạch');
      return false;
    }

    // Kiểm tra định dạng EAN13
    if (barcodeFormat === 'EAN13' && (barcodeData.length !== 13 || !/^\d+$/.test(barcodeData))) {
      setStatus('Mã EAN13 phải có đúng 13 ký tự số');
      return false;
    }

    // Kiểm tra định dạng UPC
    if (barcodeFormat === 'UPC' && (barcodeData.length !== 12 || !/^\d+$/.test(barcodeData))) {
      setStatus('Mã UPC phải có đúng 12 ký tự số');
      return false;
    }

    return true;
  };

  // Cấu hình in cho một tem
  const singleLabelRef = useRef<HTMLDivElement>(null);
  const handleSingleLabelPrint = useReactToPrint({
    contentRef: singleLabelRef,
    documentTitle: `Barcode-${barcodeData}-Single`,
    pageStyle: `
      @page {
        size: ${selectedPrinter.labelWidth}mm ${selectedPrinter.labelHeight}mm;
        margin: 0mm;
        padding: 0mm;
      }
      @media print {
        html, body {
          margin: 0;
          padding: 0;
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }
        .single-label-container {
          width: ${selectedPrinter.labelWidth}mm !important;
          height: ${selectedPrinter.labelHeight}mm !important;
          margin: 0 !important;
          padding: 0 !important;
          background-color: #fff !important;
        }
        .barcode-label {
          margin: 0 !important;
          padding: 0 !important;
          background-color: #fff !important;
        }
        svg {
          width: 100% !important;
          height: 100% !important;
        }
      }
    `,
    onBeforePrint: () => {
      setStatus('Đang chuẩn bị in một tem...');
      return new Promise((resolve) => {
        setTimeout(resolve, 250);
      });
    },
    onAfterPrint: () => {
      setStatus('In một tem thành công!');
    },
    onPrintError: (errorLocation: string, error: Error) => {
      setStatus(`Lỗi khi in một tem tại ${errorLocation}: ${error.message}`);
      console.error('Lỗi in một tem:', error);
    }
  });

  // Cấu hình in cho nhiều tem
  const multiLabelRef = useRef<HTMLDivElement>(null);
  const handleMultiLabelPrint = useReactToPrint({
    contentRef: multiLabelRef,
    documentTitle: `Barcode-${barcodeData}-Multi`,
    pageStyle: `
      @page {
        size: ${selectedPrinter.labelWidth * selectedPrinter.maxLabelsPerRow}mm ${selectedPrinter.labelHeight}mm;
        margin: 0;
        padding: 0;
      }
      @media print {
        html, body {
          margin: 0;
          padding: 0;
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
          width: ${selectedPrinter.labelWidth * selectedPrinter.maxLabelsPerRow}mm;
          height: ${selectedPrinter.labelHeight}mm;
        }
        .print-container {
          margin: 0 !important;
          padding: 0 !important;
          background-color: #fff !important;
          width: ${selectedPrinter.labelWidth * selectedPrinter.maxLabelsPerRow}mm !important;
          height: ${selectedPrinter.labelHeight}mm !important;
        }
        .print-page {
          width: ${selectedPrinter.labelWidth * selectedPrinter.maxLabelsPerRow}mm !important;
          height: ${selectedPrinter.labelHeight}mm !important;
          margin: 0 !important;
          padding: 0 !important;
          background-color: #fff !important;
          page-break-inside: avoid !important;
          display: flex !important;
          flex-direction: row !important;
          justify-content: flex-start !important;
          align-items: center !important;
        }
        .single-label-container {
          width: ${selectedPrinter.labelWidth - 4}mm !important;
          height: ${selectedPrinter.labelHeight}mm !important;
          margin: 0 !important;
          padding: 0 !important;
          background-color: #fff !important;
          display: flex !important;
          justify-content: center !important;
          align-items: center !important;
        }
        .barcode-label {
          margin: 0 !important;
          padding: 0 !important;
          background-color: #fff !important;
        }
        svg {
          width: 100% !important;
          height: 100% !important;
          margin: 0 !important;
          padding: 0 !important;
        }
      }
    `,
    onBeforePrint: () => {
      setStatus('Đang chuẩn bị in...');
      return new Promise((resolve) => {
        setTimeout(resolve, 500);
      });
    },
    onAfterPrint: () => {
      setStatus('In thành công!');
      setIsPrintPreview(false);
    },
    onPrintError: (errorLocation: string, error: Error) => {
      setStatus(`Lỗi khi in tại ${errorLocation}: ${error.message}`);
      console.error('Lỗi in:', error);
    }
  });

  // Xử lý in một tem
  const handlePrintSingleLabel = () => {
    if (validateBarcodeData()) {
      setStatus('Đang chuẩn bị in một tem...');
      handleSingleLabelPrint();
    }
  };

  // Xử lý in nhiều tem
  const handlePrintMultiLabel = () => {
    if (validateBarcodeData()) {
      setStatus('Đang chuẩn bị in nhiều tem...');
      handleMultiLabelPrint();
    }
  };

  // Chuyển đổi sang chế độ xem trước in
  const showPrintPreview = () => {
    if (validateBarcodeData()) {
      setIsPrintPreview(true);
    }
  };

  // Xuất mã vạch dưới dạng SVG có độ phân giải cao
  const exportHighResSVG = () => {
    if (!previewRef.current) {
      setStatus('Không tìm thấy mã vạch để xuất');
      return;
    }

    try {
      const svgContent = new XMLSerializer().serializeToString(previewRef.current);
      const svgBlob = new Blob([svgContent], { type: 'image/svg+xml' });
      const url = URL.createObjectURL(svgBlob);

      const link = document.createElement('a');
      link.href = url;
      link.download = `barcode-${barcodeData}-${barcodeFormat}.svg`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setStatus('Đã xuất SVG độ phân giải cao thành công!');
    } catch (error: any) {
      console.error('Lỗi khi xuất SVG:', error);
      setStatus(`Lỗi khi xuất SVG: ${error.message}`);
    }
  };

  // Xuất mã vạch dưới dạng PNG độ phân giải cao
  const exportHighResPNG = () => {
    if (!previewRef.current) {
      setStatus('Không tìm thấy mã vạch để xuất');
      return;
    }

    try {
      const svgContent = new XMLSerializer().serializeToString(previewRef.current);
      const svgBlob = new Blob([svgContent], { type: 'image/svg+xml' });
      const url = URL.createObjectURL(svgBlob);

      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const scale = selectedPrinter.dpi / 96;
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.scale(scale, scale);
          ctx.drawImage(img, 0, 0);

          canvas.toBlob((blob) => {
            if (blob) {
              const pngUrl = URL.createObjectURL(blob);
              const link = document.createElement('a');
              link.href = pngUrl;
              link.download = `barcode-${barcodeData}-${barcodeFormat}-${selectedPrinter.dpi}dpi.png`;
              document.body.appendChild(link);
              link.click();
              document.body.removeChild(link);
              URL.revokeObjectURL(pngUrl);
              setStatus('Đã xuất PNG độ phân giải cao thành công!');
            }
          }, 'image/png');
        }

        URL.revokeObjectURL(url);
      };

      img.src = url;
    } catch (error: any) {
      console.error('Lỗi khi xuất PNG:', error);
      setStatus(`Lỗi khi xuất PNG: ${error.message}`);
    }
  };

  return (
    <div className="barcode-generator">
      <h1>Tạo và in mã vạch chất lượng cao</h1>

      {isPrintPreview ? (
        <div className="print-preview-panel">
          <div className="print-preview-controls" style={{ marginBottom: '20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <button
              onClick={() => {
                setIsPrintPreview(false);
                // Đảm bảo mã vạch được tạo lại khi quay về
                if (previewRef.current) {
                  const settings = selectedPrinter.barcodeSettings;
                  JsBarcode(previewRef.current, barcodeData, {
                    format: barcodeFormat,
                    width: settings.width,
                    height: settings.height,
                    displayValue: displayValue,
                    margin: settings.margin,
                    fontSize: settings.fontSize,
                    textMargin: 2,
                    background: '#FFFFFF',
                    lineColor: '#000000',
                  });
                }
              }}
              className="back-button"
              style={{ padding: '8px 16px', fontSize: '14px', borderRadius: '4px', border: 'none', backgroundColor: '#f0f0f0', cursor: 'pointer' }}
            >
              ← Quay lại chỉnh sửa
            </button>
            <button
              onClick={handlePrintMultiLabel}
              className="print-button large"
              style={{ padding: '8px 24px', fontSize: '16px', borderRadius: '4px', border: 'none', backgroundColor: '#4CAF50', color: 'white', cursor: 'pointer' }}
            >
              In ngay
            </button>
          </div>

          <div className="print-preview-container" style={{ display: 'flex', flexWrap: 'wrap', gap: '20px', padding: '20px', backgroundColor: '#f5f5f5', borderRadius: '8px', maxWidth: '100%', overflow: 'auto' }}>
            <div style={{ width: '100%', marginBottom: '20px' }}>
              <h2>Xem trước in ({quantity} nhãn)</h2>
              <p>Kích thước thực: {selectedPrinter.labelWidth}mm x {selectedPrinter.labelHeight}mm</p>
              <p>Máy in: {selectedPrinter.name} ({selectedPrinter.dpi} DPI)</p>
            </div>

            <div className="print-preview-labels" style={{ display: 'flex', flexWrap: 'wrap', gap: '20px', justifyContent: 'flex-start' }}>
              {Array.from({ length: Math.min(quantity, 4) }).map((_, index) => (
                <div key={index} style={{ backgroundColor: '#fff', border: '1px solid #ddd', borderRadius: '4px', padding: '10px', display: 'flex', flexDirection: 'column', alignItems: 'center', minWidth: '200px' }}>
                  <div className="preview-label-border" style={{
                    border: '1px dashed #ccc', display: 'flex', justifyContent: 'center', alignItems: 'center', backgroundColor: '#fff', overflow: 'hidden', margin: '10px',
                    width: `${mmToPx(selectedPrinter.labelWidth, 96) * 0.5}px`,
                    height: `${mmToPx(selectedPrinter.labelHeight, 96) * 0.5}px`,
                  }}>
                    <SingleLabelPrint
                      barcodeData={barcodeData}
                      barcodeFormat={barcodeFormat}
                      barcodeWidth={selectedPrinter.barcodeSettings.width * 0.5}
                      barcodeHeight={selectedPrinter.barcodeSettings.height * 0.5}
                      displayValue={displayValue}
                      fontSize={selectedPrinter.barcodeSettings.fontSize * 0.5}
                      margin={selectedPrinter.barcodeSettings.margin}
                      labelWidth={selectedPrinter.labelWidth}
                      labelHeight={selectedPrinter.labelHeight}
                    />
                  </div>
                  <div className="preview-label-caption" style={{ marginTop: '5px', fontSize: '14px', color: '#666' }}>
                    Nhãn {index + 1}
                  </div>
                </div>
              ))}
            </div>

            {quantity > 4 && (
              <div className="more-labels-note" style={{ marginTop: '20px', padding: '10px', backgroundColor: '#e9ecef', borderRadius: '4px', textAlign: 'center' }}>
                +{quantity - 4} nhãn khác sẽ được in...
              </div>
            )}
          </div>
        </div>
      ) : (
        // Chế độ chỉnh sửa
        <>
          <div className="configuration-panel">
            <div className="config-section">
              <h2>Cấu hình mã vạch</h2>

              <div className="form-group">
                <label>Dữ liệu mã vạch:</label>
                <input
                  type="text"
                  value={barcodeData}
                  onChange={(e) => setBarcodeData(e.target.value)}
                  placeholder="Nhập dữ liệu mã vạch"
                />
              </div>

              <div className="form-group">
                <label>Định dạng mã vạch:</label>
                <select
                  value={barcodeFormat}
                  onChange={(e) => setBarcodeFormat(e.target.value)}
                >
                  <option value="CODE128">CODE128 (Ký tự chữ và số)</option>
                  <option value="EAN13">EAN13 (13 ký tự số)</option>
                  <option value="UPC">UPC (12 ký tự số)</option>
                  <option value="CODE39">CODE39 (Chữ hoa và số)</option>
                  <option value="ITF14">ITF14 (14 ký tự số)</option>
                  <option value="MSI">MSI (Chỉ số)</option>
                  <option value="PHARMACODE">PHARMACODE (Dược phẩm)</option>
                </select>
              </div>

              <div className="form-group">
                <label>Số lượng nhãn:</label>
                <input
                  type="number"
                  min="2"
                  max="100"
                  value={quantity}
                  onChange={(e) => setQuantity(parseInt(e.target.value) || 2)}
                />
              </div>

              <div className="form-group checkbox">
                <label>
                  <input
                    type="checkbox"
                    checked={displayValue}
                    onChange={(e) => setDisplayValue(e.target.checked)}
                  />
                  Hiển thị dữ liệu dưới mã vạch
                </label>
              </div>
            </div>

            <div className="config-section">
              <h2>Cấu hình máy in</h2>
              <div className="form-group">
                <label>Chọn máy in:</label>
                <select
                  value={selectedPrinter.name}
                  onChange={(e) => {
                    const printer = getPrinterConfig(e.target.value);
                    setSelectedPrinter(printer);
                    optimizeForPrinter();
                  }}
                >
                  {availablePrinters.map((printer) => (
                    <option key={printer.name} value={printer.name}>
                      {printer.name} - {printer.model}
                    </option>
                  ))}
                </select>
              </div>

              <div className="printer-info">
                <p><strong>Loại giấy:</strong> {selectedPrinter.paperType}</p>
                <p><strong>Kích thước nhãn:</strong> {selectedPrinter.labelWidth}mm x {selectedPrinter.labelHeight}mm</p>
                <p><strong>Độ phân giải:</strong> {selectedPrinter.dpi} DPI</p>
                <p><strong>Số nhãn tối đa mỗi hàng:</strong> {selectedPrinter.maxLabelsPerRow}</p>
                <p><strong>Mô tả:</strong> {selectedPrinter.description}</p>
              </div>

              <button
                className="optimize-button"
                onClick={optimizeForPrinter}
              >
                Tối ưu cho {selectedPrinter.name}
              </button>
            </div>
          </div>

          <div className="preview-panel">
            <h2>Xem trước mã vạch</h2>
            <div className="barcode-preview">
              <svg ref={previewRef}></svg>
            </div>

            {status && (
              <div className={`status-message ${status.includes('thành công') ? 'success' : status.includes('Lỗi') ? 'error' : 'info'}`}>
                {status}
              </div>
            )}

            <div className="action-buttons">
              <button
                className="preview-button"
                onClick={showPrintPreview}
              >
                Xem trước in
              </button>

              <button
                className="print-button"
                onClick={handlePrintMultiLabel}
              >
                In trực tiếp
              </button>
            </div>

            <div className="export-buttons">
              <button
                className="export-button svg"
                onClick={exportHighResSVG}
              >
                Xuất SVG
              </button>
              <button
                className="export-button png"
                onClick={exportHighResPNG}
              >
                Xuất PNG ({selectedPrinter.dpi} DPI)
              </button>
            </div>
          </div>
        </>
      )}

      {/* Khu vực in ấn */}
      <div style={{ display: 'none' }}>
        <SingleLabelPrint
          ref={singleLabelRef}
          barcodeData={barcodeData}
          barcodeFormat={barcodeFormat}
          barcodeWidth={selectedPrinter.barcodeSettings.width}
          barcodeHeight={selectedPrinter.barcodeSettings.height}
          displayValue={displayValue}
          fontSize={selectedPrinter.barcodeSettings.fontSize}
          margin={selectedPrinter.barcodeSettings.margin}
          labelWidth={selectedPrinter.labelWidth}
          labelHeight={selectedPrinter.labelHeight}
        />
        <MultiLabelPrint
          ref={multiLabelRef}
          barcodeData={barcodeData}
          barcodeFormat={barcodeFormat}
          barcodeWidth={selectedPrinter.barcodeSettings.width}
          barcodeHeight={selectedPrinter.barcodeSettings.height}
          displayValue={displayValue}
          fontSize={selectedPrinter.barcodeSettings.fontSize}
          margin={selectedPrinter.barcodeSettings.margin}
          labelWidth={selectedPrinter.labelWidth}
          labelHeight={selectedPrinter.labelHeight}
          quantity={quantity}
        />
      </div>
    </div>
  );
};

export default HighResBarcodeGenerator; 