import React, { useState, useRef, useEffect } from 'react';
import { PrinterConfig, availablePrinters, defaultPrinterConfig } from '../config/printer.config';
import { useReactToPrint } from 'react-to-print';
import { SingleLabelPrint } from './SingleLabelPrint';
import { MultiLabelPrint } from './MultiLabelPrint';
import JsBarcode from 'jsbarcode';
import '../styles/printer.scss';

interface PrinterFormProps {
    sampleId?: string;
    sampleName?: string;
    quantity: number;
    printerName?: string;
    onPrintSuccess?: () => void;
    onPrintError?: (error: any) => void;
}

const PrinterForm: React.FC<PrinterFormProps> = ({
    sampleId,
    sampleName,
    quantity,
    printerName,
    onPrintSuccess,
    onPrintError
}) => {
    // State for barcode configuration
    const [barcodeData, setBarcodeData] = useState<string>(sampleId || 'TC0000001');
    const [barcodeFormat, setBarcodeFormat] = useState<string>('CODE128');
    const [displayValue, setDisplayValue] = useState<boolean>(true);
    const [selectedPrinter, setSelectedPrinter] = useState<PrinterConfig>(defaultPrinterConfig);
    const [status, setStatus] = useState<string>('');

    // Refs for printing
    const previewRef = useRef<SVGSVGElement>(null);
    const singleLabelRef = useRef<HTMLDivElement>(null);
    const multiLabelRef = useRef<HTMLDivElement>(null);

    // Set up printer configuration based on selected printer
    useEffect(() => {
        if (printerName) {
            const printer = availablePrinters.find(p => p.name === printerName || p.model === printerName);
            if (printer) {
                setSelectedPrinter(printer);
            }
        }
    }, [printerName]);

    // Update barcode data when sampleId changes
    useEffect(() => {
        if (sampleId) {
            setBarcodeData(sampleId);
        }
    }, [sampleId]);

    // Generate preview barcode when data changes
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
                if (onPrintError) onPrintError(error);
            }
        }
    }, [barcodeData, barcodeFormat, displayValue, selectedPrinter]);

    // Validate barcode data
    const validateBarcodeData = (): boolean => {
        if (!barcodeData) {
            setStatus('Vui lòng chọn mẫu xét nghiệm');
            return false;
        }
        return true;
    };

    // Handle printing configuration for multiple labels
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
            if (onPrintSuccess) onPrintSuccess();
        },
        onPrintError: (errorLocation: string, error: Error) => {
            setStatus(`Lỗi khi in tại ${errorLocation}: ${error.message}`);
            console.error('Lỗi in:', error);
            if (onPrintError) onPrintError(error);
        }
    });

    // Execute print function
    const printBarcode = () => {
        if (validateBarcodeData()) {
            setStatus('Đang chuẩn bị in...');
            handleMultiLabelPrint();
        }
    };

    return (
        <div className="barcode-printer-container">
            {/* Hidden SVG for barcode generation */}
            <svg ref={previewRef} style={{ display: 'none' }}></svg>

            {/* Hidden print areas */}
            <div style={{ display: 'none' }}>
                <div ref={multiLabelRef}>
                    <MultiLabelPrint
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

            {/* Status message */}
            {status && <div className="print-status">{status}</div>}

            {/* Expose the print function */}
            <button
                style={{ display: 'none' }}
                onClick={printBarcode}
                id="trigger-print-button"
            ></button>
        </div>
    );
};

export default PrinterForm; 