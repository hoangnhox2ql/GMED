"use client";
import React, { useImperativeHandle, useRef, useState, forwardRef } from "react";
import { InputText } from "primereact/inputtext";
import { Button } from "primereact/button";
import TestIndexList from "./TestIndexListForm";

const TestIndexSet = forwardRef((_, ref) => {
  const [showForm2, setShowForm2] = useState(false); // Trạng thái hiển thị Form2
  const [selectedValue, setSelectedValue] = useState(""); // Lưu chỉ số xét nghiệm
  const [machineCode, setMachineCode] = useState("");
  const [unit, setUnit] = useState("");
  const [conversion, setConversion] = useState("");

  // Expose `getFormData` method for parent component
  useImperativeHandle(ref, () => ({
    getFormData: () => ({
      testIndex: selectedValue,
      machineCode,
      unit,
      conversion,
    }),
  }));

  // Callback khi chọn dữ liệu từ Form2
  const handleSelect = (value: string) => {
    setSelectedValue(value); // Cập nhật giá trị đã chọn
    setShowForm2(false); // Đóng Form2
  };

  return (
    <div
      className="container"
      style={{
        display: "flex",
        gap: "20px",
        alignItems: "stretch",
        width: "100%",
        height: "100%",
      }}
    >
      {/* Form 1 */}
      <div
        className="form1"
        style={{
          padding: "20px",
          flex: "1",
          backgroundColor: "#fff",
        }}
      >
        <h3 style={{ marginBottom: "20px" }}>Cấu hình chỉ số xét nghiệm</h3>

        {/* Trường 1: Chỉ số xét nghiệm */}
        <div className="field" style={{ marginBottom: "15px" }}>
          <label htmlFor="testIndex">Chỉ số xét nghiệm:</label>
          <InputText
            id="testIndex"
            value={selectedValue}
            placeholder="Chọn chỉ số"
            style={{ width: "100%", cursor: "pointer" }}
            onFocus={() => setShowForm2(true)} // Hiển thị Form2 khi focus
            readOnly
          />
        </div>

        {/* Trường 2: Mã chỉ số trên máy */}
        <div className="field" style={{ marginBottom: "15px" }}>
          <label htmlFor="machineCode">Mã chỉ số trên máy:</label>
          <InputText
            id="machineCode"
            value={machineCode}
            onChange={(e) => setMachineCode(e.target.value)}
            style={{ width: "100%" }}
          />
        </div>

        {/* Trường 3: Đơn vị trả về */}
        <div className="field" style={{ marginBottom: "15px" }}>
          <label htmlFor="unit">Đơn vị trả về:</label>
          <InputText
            id="unit"
            value={unit}
            onChange={(e) => setUnit(e.target.value)}
            style={{ width: "100%" }}
          />
        </div>

        {/* Trường 4: Giá trị chuyển đổi */}
        <div className="field" style={{ marginBottom: "20px" }}>
          <label htmlFor="conversion">Giá trị chuyển đổi:</label>
          <InputText
            id="conversion"
            value={conversion}
            onChange={(e) => setConversion(e.target.value)}
            style={{ width: "100%" }}
          />
        </div>

        {/* Nút Cấu hình */}
        <Button
          label="Cấu hình"
          icon="pi pi-plus"
          className="p-button-primary"
          style={{ width: "150px" }}
        />
      </div>

      {/* Form 2 - Hiển thị bên phải */}
      {showForm2 && <TestIndexList onSelect={handleSelect} />}
    </div>
  );
});

export default TestIndexSet;
