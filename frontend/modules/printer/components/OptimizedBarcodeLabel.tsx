import React, { useEffect, useRef } from 'react';
import JsBarcode from 'jsbarcode';

interface OptimizedBarcodeLabelProps {
  data: string;
  format: string;
  width: number;
  height: number;
  displayValue: boolean;
  fontSize: number;
  margin: number;
  labelWidth: number;
  labelHeight: number;
}

export const OptimizedBarcodeLabel: React.FC<OptimizedBarcodeLabelProps> = React.memo(({
  data,
  format,
  width,
  height,
  displayValue,
  fontSize,
  margin,
  labelWidth,
  labelHeight
}) => {
  const barcodeRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (barcodeRef.current) {
      try {
        JsBarcode(barcodeRef.current, data, {
          format: format,
          width: width,
          height: height,
          displayValue: displayValue,
          margin: margin,
          fontSize: fontSize,
          textMargin: 2,
          background: '#FFFFFF',
          lineColor: '#000000',
        });
      } catch (error) {
        console.error("Lỗi tạo mã vạch:", error);
      }
    }
  }, [data, format, width, height, displayValue, fontSize, margin]);

  return (
    <div className="barcode-label" style={{
      width: `${labelWidth}mm`,
      height: `${labelHeight}mm`,
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: '#FFFFFF'
    }}>
      <svg ref={barcodeRef}></svg>
    </div>
  );
});

OptimizedBarcodeLabel.displayName = 'OptimizedBarcodeLabel';

export default OptimizedBarcodeLabel; 