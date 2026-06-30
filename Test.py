import time
import serial
from dataclasses import dataclass
from typing import List, Tuple

# ===== ASTM control chars =====
ENQ = b'\x05'
ACK = b'\x06'
EOT = b'\x04'
STX = b'\x02'
ETX = b'\x03'
CR  = b'\x0D'
LF  = b'\x0A'

# ===== Config (sửa cho phù hợp hệ thống bạn) =====
PORT        = "COM1"       # ví dụ Windows: COM3, COM5... ; Linux: /dev/ttyUSB0
BAUDRATE    = 9600
BYTESIZE    = serial.EIGHTBITS
PARITY      = serial.PARITY_NONE
STOPBITS    = serial.STOPBITS_ONE
READ_TIMEOUT = 2.0          # giây cho các lần chờ read()

# ------- Thông tin thiết bị/host -------
BARCODE     = "100000006"
DEVICE_NAME = "Cobas_6000"     # H-5 khi gửi từ “thiết bị”
HOST_NAME   = "host"            # H-10 khi gửi từ “thiết bị”

# ===== Các kết quả cần gửi (ACN 148 + 149 + 150) =====
# (acn, test_name, result_val, unit, flag, ref_range)
MULTI_RESULTS: List[Tuple[str, str, str, str, str, str]] = [
    ("148", "hCG", "2231", "mIU/mL", "N", ""),      # ví dụ hCG
    ("149", "ALT", "35",   "U/L",    "N", "0-41"),  # ví dụ ALT
    ("150", "AST", "29",   "U/L",    "N", "0-40"),  # ví dụ AST
]

# ================= Helpers: ASTM / Framing =================

def bcc_checksum(between_stx_and_etx: bytes, include_cr_in_sum: bool = True) -> bytes:
    """
    BCC = 1 byte hex (2 ascii) của tổng 8-bit các ký tự:
    - payload giữa STX..ETX (tùy site: có/không cộng CR trước ETX)
    - + ETX (đa số site cộng ETX)
    """
    total = 0
    for ch in between_stx_and_etx:
        if not include_cr_in_sum and ch == CR[0]:
            continue
        total = (total + ch) & 0xFF
    total = (total + ETX[0]) & 0xFF
    return f"{total:02X}".encode("ascii")

def make_frame(seq_num: int, record: str, include_cr_in_sum: bool = True) -> bytes:
    """
    Tạo frame: <STX><seq><record><CR><ETX><BCC><CR><LF>
    """
    payload = f"{seq_num}{record}".encode("ascii") + CR
    bcc = bcc_checksum(payload, include_cr_in_sum)
    return STX + payload + ETX + bcc + CR + LF

def send_message_frames(ser: serial.Serial, records: List[str], include_cr_in_sum: bool = True) -> None:
    """
    Thủ tục ASTM E1381:
    - ENQ
    - Đợi ACK
    - Gửi từng frame (seq 1..7 lặp), đợi ACK mỗi frame
    - EOT
    """
    # Xin quyền gửi
    ser.write(ENQ)
    ser.flush()
    if ser.read(1) != ACK:
        raise RuntimeError("Không nhận được ACK sau ENQ (host chưa sẵn sàng).")

    seq = 1
    for rec in records:
        frame = make_frame(seq, rec, include_cr_in_sum)
        ser.write(frame)
        ser.flush()
        # Đợi ACK từng frame
        if ser.read(1) != ACK:
            raise RuntimeError(f"Không nhận được ACK cho frame seq={seq}.")
        seq = 1 if seq == 7 else seq + 1

    # Kết thúc phiên
    ser.write(EOT)
    ser.flush()

def recv_message_frames(ser: serial.Serial, timeout: float = 10.0) -> List[str]:
    """
    Nhận một message ASTM (1..N frame), trả danh sách record (string).
    Trình tự:
    - Đợi ENQ
    - ACK lại
    - Nhận frame(s): STX ... ETX BCC CR LF ; ACK từng frame
    - Kết thúc khi thấy EOT
    """
    ser.timeout = READ_TIMEOUT
    start = time.time()

    # Đợi ENQ
    while True:
        if time.time() - start > timeout:
            raise TimeoutError("Hết hạn chờ ENQ từ host.")
        ch = ser.read(1)
        if not ch:
            continue
        if ch == ENQ:
            ser.write(ACK)  # nhận quyền
            ser.flush()
            break

    records: List[str] = []
    while True:
        # Đọc tới STX
        ch = ser.read(1)
        if not ch:
            continue
        if ch == STX:
            # đọc seq + record cho đến ETX
            buf = bytearray()
            while True:
                b = ser.read(1)
                if not b:
                    continue
                if b == ETX:
                    break
                buf.extend(b)
            # đọc BCC (2 hex) + CR + LF
            _bcc = ser.read(2)  # "AB"
            ser.read(2)         # CR LF

            # payload là: <seq><record><CR>
            if not buf:
                ser.write(ACK)
                ser.flush()
                continue
            # tách seq
            _seq_char = chr(buf[0])
            payload = bytes(buf[1:])  # record + CR
            record = payload[:-1].decode("ascii", errors="ignore") if payload.endswith(CR) \
                     else payload.decode("ascii", errors="ignore")

            records.append(record)

            # ACK lại frame
            ser.write(ACK)
            ser.flush()
        elif ch == EOT:
            break
        else:
            # bỏ qua rác
            continue

    return records

# ================= Builders: TSREQ / RSUPL (thiết bị chiều lên host) ===============

def build_tsreq_message(device: str, host: str, barcode: str,
                        rack: str = "5072", pos: str = "1",
                        sample_type: str = "S1", container: str = "SC") -> List[str]:
    """
    Message: H + Q + L  (thiết bị → host)  : TSREQ^REAL
    """
    h = f"H|\\^&|||{device}|||||{host}|TSREQ^REAL|P|1"
    # Q-3 = ^^<barcode>^0^<rack>^<pos>^^<sample_type>^<container>
    q = f"Q|1|^^{barcode:>16}^0^{rack}^{pos}^^{sample_type}^{container}||ALL||||||||O"
    l = "L|1|N"
    return [h, q, l]

def build_rsupl_multi(device: str, host: str, barcode: str,
                      results: List[Tuple[str, str, str, str, str, str]],
                      result_status: str = "F") -> List[str]:
    """
    Xây RSUPL có nhiều R-record (mỗi ACN một R).
    results: list of tuple (acn, test_name, result_val, unit, flag, ref_range)
    """
    now = time.strftime("%Y%m%d%H%M%S")
    h = f"H|\\^&|||{device}|||||{host}|RSUPL^REAL|P|1"

    # O-record: barcode + ACN đầu tiên (một số host không yêu cầu liệt kê toàn bộ ACN ở O-5)
    first_acn = results[0][0] if results else ""
    o = f"O|1|{barcode}||^^^{first_acn}^|R||{now}||||N||||1|||||||{now}|||F"

    r_records = []
    for idx, (acn, test_name, result_val, unit, flag, ref_range) in enumerate(results, start=1):
        # R-3 = ^^^ACN^
        # R-4 = value ; R-5 = unit ; R-6 = ref range ; R-7 = flag ; R-9 = status ; R-11 = datetime
        r = f"R|{idx}|^^^{acn}^|{result_val}|{unit}|{ref_range}|{flag}||{result_status}|||{now}"
        r_records.append(r)

    l = "L|1|N"
    return [h, o] + r_records + [l]

# ================= Main simulation logic =================

@dataclass
class SimConfig:
    port: str = PORT
    baudrate: int = BAUDRATE
    bytesize: int = BYTESIZE
    parity: str = PARITY
    stopbits: int = STOPBITS
    timeout: float = READ_TIMEOUT
    include_cr_in_sum: bool = True

def simulate_cobas():
    cfg = SimConfig()
    with serial.Serial(
        port=cfg.port,
        baudrate=cfg.baudrate,
        bytesize=cfg.bytesize,
        parity=cfg.parity,
        stopbits=cfg.stopbits,
        timeout=cfg.timeout,
        write_timeout=cfg.timeout
    ) as ser:

        print(f"[SIM] Opened {cfg.port} {cfg.baudrate}, waiting 1s...")
        time.sleep(1.0)

        # 1) Thiết bị gửi TSREQ hỏi chỉ định cho BARCODE
        tsreq_records = build_tsreq_message(DEVICE_NAME, HOST_NAME, BARCODE)
        print("[SIM] Sending TSREQ frames...")
        send_message_frames(ser, tsreq_records, include_cr_in_sum=cfg.include_cr_in_sum)
        print("[SIM] TSREQ sent. Waiting for ORDER from host...")

        # 2) Chờ Host gửi Order (H/O/L). Đọc records inbound.
        inbound = recv_message_frames(ser, timeout=60.0)  # chờ tối đa 60s
        print("[SIM] Received ORDER message from host:")
        for rec in inbound:
            print("   ", rec)

        # Tùy chọn: parse ACN order từ O-5 (không bắt buộc để gửi kết quả)
        has_order_for_barcode = False
        acns_from_order: List[str] = []
        for rec in inbound:
            if rec.startswith("O|"):
                parts = rec.split('|')
                if len(parts) >= 6:
                    o3 = parts[2].strip()
                    o5 = parts[4]
                    if o3 == BARCODE:
                        has_order_for_barcode = True
                        for item in o5.split('\\'):
                            comp = item.split('^')
                            if len(comp) >= 4 and comp[3]:
                                acns_from_order.append(comp[3])

        if not has_order_for_barcode:
            print("[SIM] Warning: Không thấy O-3 trùng barcode; vẫn tiếp tục gửi kết quả mẫu.")
        else:
            print(f"[SIM] Host ordered ACN(s): {acns_from_order or ['(không parse được)']}")

        # 3) Gửi RSUPL với 3 kết quả (148, 149, 150)
        rsupl_records = build_rsupl_multi(
            DEVICE_NAME, HOST_NAME, BARCODE,
            MULTI_RESULTS,
            result_status="F"
        )
        print("[SIM] Sending RSUPL (multi results) frames...")
        send_message_frames(ser, rsupl_records, include_cr_in_sum=cfg.include_cr_in_sum)
        print("[SIM] RSUPL sent. Done.")

if __name__ == "__main__":
    simulate_cobas()
