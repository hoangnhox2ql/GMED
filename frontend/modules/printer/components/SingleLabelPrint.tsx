import React from 'react';
import { OptimizedBarcodeLabel } from './OptimizedBarcodeLabel';

interface SingleLabelPrintProps {
  barcodeData: string;
  barcodeFormat: string;
  barcodeWidth: number;
  barcodeHeight: number;
  displayValue: boolean;
  fontSize: number;
  margin: number;
  labelWidth: number;
  labelHeight: number;
}

export const SingleLabelPrint = React.forwardRef<HTMLDivElement, SingleLabelPrintProps>((props, ref) => {
  const {
    barcodeData,
    barcodeFormat,
    barcodeWidth,
    barcodeHeight,
    displayValue,
    fontSize,
    margin,
    labelWidth,
    labelHeight,
  } = props;

  return (
    <div ref={ref} className="single-label-container" style={{
      width: `${labelWidth - 4}mm`,
      height: `${labelHeight}mm`,
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: '#fff',
      border: '1px dashed #ccc',
      boxSizing: 'border-box',
      margin: '0 2mm',
      padding: '0',
      overflow: 'hidden'
    }}>
      <OptimizedBarcodeLabel
        data={barcodeData}
        format={barcodeFormat}
        width={barcodeWidth}
        height={barcodeHeight}
        displayValue={displayValue}
        fontSize={fontSize}
        margin={0}
        labelWidth={labelWidth - 4}
        labelHeight={labelHeight}
      />
    </div>
  );
});

SingleLabelPrint.displayName = 'SingleLabelPrint';

export default SingleLabelPrint; 