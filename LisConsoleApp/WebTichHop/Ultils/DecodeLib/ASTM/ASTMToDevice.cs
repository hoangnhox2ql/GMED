using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;

namespace WebTichHop.Ultils.DecodeLib.ASTM
{
    public static class Cobas6000AstmMinimal
    {
        // ASTM E1381 control chars
        private const char STX = (char)0x02;
        private const char ETX = (char)0x03;
        private const char EOT = (char)0x04;
        private const char CR  = (char)0x0D;
        private const char LF  = (char)0x0A;

        private const char Field = '|';
        private const char Comp  = '^';
        private const char Rep   = '\\'; // backslash

        public sealed class Options
        {
            /// <summary>Barcode/Sample ID – bắt buộc (đặt vào O-3)</summary>
            public string Barcode { get; set; } = "";

            /// <summary>Danh sách ACN (lis_lab_indicator), ví dụ ["148","137"] – bắt buộc</summary>
            public IEnumerable<string> Acns { get; set; } = Array.Empty<string>();

            /// <summary>Tên analyzer để đặt vào H-5 (ví dụ "cobas6000") – bắt buộc</summary>
            public string ReceivingApp { get; set; } = "cobas6000";

            /// <summary>Tên host (đặt vào H-10). Mặc định "host^LIS"</summary>
            public string SendingApp { get; set; } = "host^LIS";

            /// <summary>Message type (H-11). Khuyến nghị "TSDWN^REPLY"; có site dùng "O"</summary>
            public string MessageType { get; set; } = "TSDWN^REPLY";

            /// <summary>Priority O-6: "R" hoặc ""</summary>
            public string Priority { get; set; } = "R";

            /// <summary>Action code (O-13): "N" hoặc ""</summary>
            public string ActionCode { get; set; } = "N";

            /// <summary>Có bọc khung ASTM E1381 không</summary>
            public bool IncludeFraming { get; set; } = true;

            /// <summary>Cộng cả CR trước ETX vào checksum? (đa số site: true)</summary>
            public bool IncludeCRInChecksum { get; set; } = true;

            /// <summary>Thêm EOT ở cuối (nếu IncludeFraming)</summary>
            public bool AppendEot { get; set; } = true;
        }

        /// <summary>
        /// Xây bản tin Order tối giản (H / O / L) đúng profile cobas 6000.
        /// Đầu vào chỉ cần: Barcode + danh sách ACN.
        /// </summary>
        public static string BuildOrder(Options opt)
        {
            if (opt == null) throw new ArgumentNullException(nameof(opt));
            var acns = (opt.Acns ?? Array.Empty<string>())
                       .Where(s => !string.IsNullOrWhiteSpace(s))
                       .Select(s => s.Trim()).ToArray();

            if (string.IsNullOrWhiteSpace(opt.Barcode))
                throw new ArgumentException("Barcode is required.", nameof(opt.Barcode));
            if (string.IsNullOrWhiteSpace(opt.ReceivingApp))
                throw new ArgumentException("ReceivingApp (analyzer) is required.", nameof(opt.ReceivingApp));
            if (acns.Length == 0)
                throw new ArgumentException("At least one ACN is required.", nameof(opt.Acns));

            string h = BuildH(opt);
            string o = BuildO(opt, acns);
            string l = "L|1|N";

            if (!opt.IncludeFraming)
                return h + CR + o + CR + l + CR;

            var frames = new List<string> { h, o, l };
            var sb = new StringBuilder();
            int seq = 1;

            foreach (var rec in frames)
            {
                // payload giữa STX..ETX: <seq><record><CR>
                string payload = seq.ToString() + rec + CR;
                sb.Append(Frame(payload, opt.IncludeCRInChecksum));
                seq = (seq % 7) + 1; // 1..7 lặp theo ASTM
            }
            if (opt.AppendEot) sb.Append(EOT);
            return sb.ToString();
        }

        private static string BuildH(Options opt)
        {
            // Pattern theo log cobas: H|\^&|||<ReceivingApp>|||||<SendingApp>|<MessageType>|P|1
            // indices: [0]=H, [1]=\^&, [2]=, [3]=, [4]=Receiving, [5]=, [6]=, [7]=, [8]=,
            // [9]=Sending, [10]=MessageType, [11]=P, [12]=1
            var fields = new string[13];
            fields[0]  = "H";
            fields[1]  = "\\^&";
            fields[2]  = "";
            fields[3]  = "";
            fields[4]  = opt.ReceivingApp ?? "cobas6000";
            fields[5]  = "";
            fields[6]  = "";
            fields[7]  = "";
            fields[8]  = "";
            fields[9]  = opt.SendingApp ?? "host^LIS";
            fields[10] = opt.MessageType ?? "TSDWN^REPLY";
            fields[11] = "P";
            fields[12] = "1";
            return string.Join(Field, fields);
        }

        private static string BuildO(Options opt, IEnumerable<string> acns)
        {
            // O-5: "^^^<ACN>^" lặp bằng '\'
            static string One(string acn) => new string(Comp, 3) + acn + Comp;

            string testList = string.Join(Rep.ToString(), acns.Select(One));

            // Tối giản: O|1|<BARCODE>||<O5>|<PRIORITY>|...|<ACTION:N>
            var fields = new List<string>
            {
                "O",                // 1
                "1",                // 2 sequence
                opt.Barcode,        // 3 Specimen ID = barcode (để trần)  ← đúng shape cobas:contentReference[oaicite:2]{index=2}
                "",                 // 4 Instrument Spec ID (để trống)
                testList,           // 5 Universal Test ID = "^^^ACN^" (\-repeated) ← đúng shape cobas:contentReference[oaicite:3]{index=3}
                opt.Priority ?? "", // 6 Priority ("R" khuyến nghị)
            };

            // đảm bảo có tới field 13 để đặt ActionCode
            while (fields.Count < 12) fields.Add("");
            fields.Add(opt.ActionCode ?? ""); // 13 Action code ("N" khuyến nghị)

            return string.Join(Field, fields);
        }

        private static string Frame(string betweenStxAndEtx, bool includeCRInSum)
        {
            // BCC = tổng 8-bit của mọi ký tự trong betweenStxAndEtx
            // + ETX (đa số site) ; includeCRInSum cho phép cộng hoặc bỏ CR trước ETX
            byte sum = 0;
            foreach (char c in betweenStxAndEtx)
            {
                if (!includeCRInSum && c == CR) continue;
                unchecked { sum += (byte)c; }
            }
            unchecked { sum += (byte)ETX; } // include ETX in sum

            string bcc = sum.ToString("X2");
            var sb = new StringBuilder();
            sb.Append(STX).Append(betweenStxAndEtx).Append(ETX).Append(bcc).Append(CR).Append(LF);
            return sb.ToString();
        }
    }
}
