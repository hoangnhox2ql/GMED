import React from 'react';
import { SingleLabelPrint } from './SingleLabelPrint';

interface MultiLabelPrintProps {
  barcodeData: string;
  barcodeFormat: string;
  barcodeWidth: number;
  barcodeHeight: number;
  displayValue: boolean;
  fontSize: number;
  margin: number;
  labelWidth: number;
  labelHeight: number;
  quantity: number;
}

export const MultiLabelPrint = React.forwardRef<HTMLDivElement, MultiLabelPrintProps>((props, ref) => {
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
    quantity
  } = props;

  // Tạo mảng các trang, mỗi trang chứa tối đa 2 tem
  const pages = [];
  for (let i = 0; i < quantity; i += 2) {
    pages.push([i, i + 1 < quantity ? i + 1 : -1]);
  }

  return (
    <div ref={ref} className="print-container" style={{
      margin: '0',
      padding: '0',
      backgroundColor: '#fff'
    }}>
      {pages.map((pageLabels, pageIndex) => (
        <div
          key={pageIndex}
          className="print-page"
          style={{
            width: `${labelWidth * 2}mm`,
            height: `${labelHeight}mm`,
            margin: '0',
            padding: '0',
            backgroundColor: '#fff',
            pageBreakAfter: pageIndex < pages.length - 1 ? 'always' : 'avoid',
            pageBreakInside: 'avoid',
            display: 'flex',
            flexDirection: 'row',
            justifyContent: 'flex-start',
            alignItems: 'center'
          }}
        >
          <div style={{ 
            width: `${labelWidth}mm`,
            height: `${labelHeight}mm`,
            position: 'relative'
          }}>
            <SingleLabelPrint
              barcodeData={barcodeData}
              barcodeFormat={barcodeFormat}
              barcodeWidth={barcodeWidth}
              barcodeHeight={barcodeHeight}
              displayValue={displayValue}
              fontSize={fontSize}
              margin={margin}
              labelWidth={labelWidth}
              labelHeight={labelHeight}
            />
          </div>
          {pageLabels[1] !== -1 && (
            <div style={{ 
              width: `${labelWidth}mm`,
              height: `${labelHeight}mm`,
              position: 'relative'
            }}>
              <SingleLabelPrint
                barcodeData={barcodeData}
                barcodeFormat={barcodeFormat}
                barcodeWidth={barcodeWidth}
                barcodeHeight={barcodeHeight}
                displayValue={displayValue}
                fontSize={fontSize}
                margin={margin}
                labelWidth={labelWidth}
                labelHeight={labelHeight}
              />
            </div>
          )}
        </div>
      ))}
    </div>
  );
});

MultiLabelPrint.displayName = 'MultiLabelPrint';

export default MultiLabelPrint; 