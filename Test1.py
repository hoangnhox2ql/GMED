#!/usr/bin/env python3
import serial
import time
from typing import Iterable

# ===== CẤU HÌNH SERIAL (Thay thế cho IP/Port) =====
PORT = "COM1"           # Thay bằng cổng COM thực tế của bạn (Windows: COMx, Linux: /dev/ttySx)
BAUDRATE = 9600
BYTESIZE = serial.EIGHTBITS
PARITY   = serial.PARITY_NONE
STOPBITS = serial.STOPBITS_ONE
TIMEOUT  = 1.0          # Timeout đọc dữ liệu

FRAME_DELAY = 0.05      # Giây nghỉ giữa các frame (nhanh như thiết bị thật)
MESSAGE_DELAY = 5.0     # Giây nghỉ giữa các bản tin (giảm để test nhanh)

def build_frame(payload: str) -> bytes:
    """
    Đóng gói payload theo khung ASTM cơ bản: <STX> payload <ETX><CR>
    Lưu ý: Giữ nguyên logic của code Socket mẫu là KHÔNG tính Checksum (BCC).
    (Nếu máy LIS/Host bắt buộc Checksum, bạn sẽ cần thêm vào đây).
    """
    return b"\x02" + payload.encode("ascii") + b"\x03\x0D"

def send_message(ser: serial.Serial, frames: Iterable[str], device_name: str) -> None:
    print(f"\n=== Sending message from {device_name} ===")
    
    # 1. Gửi ENQ (Xin quyền gửi)
    ser.write(b"\x05")
    ser.flush()
    time.sleep(0.05)  # Đợi ngắn cho ENQ
    
    # 2. Thử đọc ACK phản hồi từ Host (nếu có)
    # Logic code socket cũ là "fire-and-forget" hoặc chờ lỏng lẻo
    ack = ser.read(1)
    if ack == b'\x06':
        print("[RECV] ACK received for ENQ")
    else:
        print(f"[INFO] No ACK for ENQ (got {ack}), sending frames anyway...")

    # 3. Gửi từng frame
    for idx, text in enumerate(frames, start=1):
        frame = build_frame(text)
        print(f"[{device_name}] Frame {idx}: {text}")
        
        ser.write(frame)
        ser.flush()

        # Chờ ACK sau mỗi frame
        ack = ser.read(1)
        if ack:
            print(f"[RECV] ACK={ack!r}")
        
        time.sleep(FRAME_DELAY)

    # 4. Gửi EOT ngay (Kết thúc)
    ser.write(b"\x04")
    ser.flush()
    print(f"[{device_name}] Sent EOT")

# ===== DANH SÁCH BẢN TIN (Giữ nguyên từ code Socket cũ) =====
MESSAGES = [
    (
        "CA6002",
        [
            "H|\\^&|||CA6002^1|||host|RSUPL^BATCH|P|1",
            "P|1",
            "O|1|1901142|0^5000^1^^S1^SC|R||||||N",
            "R|1|NA^^^|140|mmol/L|N||F||bmserv|202510271037|",
            "R|2|K^^^|4.2|mmol/L|N||F||bmserv|202510271037|",
        ],
    ),
    (
        "Cobas6000",
        [
            "H|\\^&|||cobas6000^1|||host|RSUPL^REAL|P|1",
            "P|1",
            "O|1|1900969|0^5067^2^^S1^SC|R||||||N",
            "R|1|GLU^^^|5.4|mmol/L|N||F||bmserv|202510271038|",
        ],
    ),
]

def main() -> None:
    try:
        # Mở cổng COM
        with serial.Serial(
            port=PORT,
            baudrate=BAUDRATE,
            bytesize=BYTESIZE,
            parity=PARITY,
            stopbits=STOPBITS,
            timeout=TIMEOUT
        ) as ser:
            
            print(f"Connected to {PORT} @ {BAUDRATE}")
            
            # Duyệt qua danh sách và gửi
            for device_name, frames in MESSAGES:
                send_message(ser, frames, device_name)
                time.sleep(MESSAGE_DELAY)
                
        print("Done. All messages sent. Serial closed.")
        
    except serial.SerialException as e:
        print(f"ERROR: Could not open serial port {PORT}. Details: {e}")

if __name__ == "__main__":
    main()