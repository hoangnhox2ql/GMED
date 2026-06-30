using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

using System;
using System.Collections.Generic;
using Newtonsoft.Json;
using System.Text.RegularExpressions;
using System.Xml;

namespace ErbaLyteDecode
{
    //Sample number + 2 Space + ID + 2 Space + symbol byte + Space + k result + Space + Na result + Space + Cl result + Space + Ca result + Space + PH result + Space + AB result + newline
    //kiểu dữ liệu mẫu "001  000000000000000704  032 2.92 132.7  93.6 1.23 7.70   0.0"
    public class ErbaLyteDec
    {
        public string DataToJson(string inputData, string deviceName)
        {
            // Tách dữ liệu thành từng dòng
            string[] lines = inputData.Split(new[] { '\n', '\r' }, StringSplitOptions.RemoveEmptyEntries);

            // Regex để phân tích từng dòng
            var regex = new Regex(@"(?<index>\d+)\s+(?<id>\d+)\s+(?<field1>\d+)\s+(?<field2>[\d.]+)\s+(?<field3>[\d.]+)\s+(?<field4>[\d.]+)\s+(?<field5>[\d.]+)\s+(?<field6>[\d.]+)\s+(?<field7>[\d.]+)");

            // Danh sách chứa tất cả kết quả
            var resultsList = new List<object>();

            // Các chỉ số xét nghiệm
            string[] labIndicators = { "K", "Na", "Cl", "CA", "PH", "AB" };

            foreach (var line in lines)
            {
                var match = regex.Match(line);
                if (match.Success)
                {
                    // Lấy mã barcode và loại bỏ các số 0 thừa
                    string barcodeId = GetLastDigits(match.Groups["id"].Value);

                    // Tạo danh sách dữ liệu cho mã barcode này
                    var data = new List<Dictionary<string, object>>();

                    // Thêm từng chỉ số và giá trị tương ứng
                    for (int i = 0; i < labIndicators.Length; i++)
                    {
                        data.Add(new Dictionary<string, object>
                        {
                            { "lis_lab_indicator_id", labIndicators[i] },
                            { "lab_indicator_value", match.Groups[$"field{i + 2}"].Value }
                        });
                    }

                    // Tạo đối tượng kết quả cho mã barcode này
                    var result = new
                    {
                        results = new
                        {
                            barcode = barcodeId,
                            device_code = deviceName,
                            updated_at = DateTimeOffset.UtcNow.ToUnixTimeSeconds(),
                            data = data
                        }
                    };

                    resultsList.Add(result);
                }
            }

            // Chuyển đổi sang JSON
            return JsonConvert.SerializeObject(resultsList, Newtonsoft.Json.Formatting.Indented);
        }
        //lọc toàn bộ số 0 thừa của mã barcode ví dụ 00000704 thì chỉ lấy 704 thôi
        private string GetLastDigits(string input)
        {
            var regex = new Regex(@"^0*(\d+)$");  // Loại bỏ các số 0 phía trước
            var match = regex.Match(input);

            return match.Success ? match.Groups[1].Value : string.Empty;
        }
    }
}
