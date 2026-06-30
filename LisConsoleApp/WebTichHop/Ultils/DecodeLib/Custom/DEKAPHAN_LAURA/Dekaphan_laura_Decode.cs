using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;
//cài trong nuget
using Newtonsoft.Json;
using System.Security.Cryptography;
using System.Diagnostics;
using System.Data;
using System.Text.RegularExpressions;

namespace DEKAPHAN_LAURA_Decode
{
    public class Dekaphan_laura
    {
        //tìm dữ liệu. giả sử dữ liệu là "^^^data ok ^^^^^^^^"
        //hàm này sẽ giúp ta chỉ lấy dữ liệu data ok với độ dài chỉ định (lenght)
        private string FindData(string datain, int lenght)
        {
            string data = "";
            int count = 0, bREAk = 0;
            int flagCount = 0;
            foreach (char c in datain)
            {
                if (c == '^')
                {
                    if (flagCount == 1)
                    {
                        bREAk++;
                    }
                    if (bREAk == lenght)
                    {
                        break;
                    }
                    // Thêm ký tự '^' vào kết quả
                }
                else
                {
                    data += c;
                    flagCount = 1;
                    bREAk++;
                    if (bREAk == lenght)
                    {
                        break;
                    }
                }
            }
            return data;
        }
        public string StringToJsonDeKALAURA(string inputData, string deviceName)
        {
            string BLD = "BLD";
            string LEU = "LEU";
            string BIL = "BIL";
            string UBG = "UBG";
            string KET = "KET";
            string GLU = "GLU";
            string PRO = "PRO";
            string pH = "pH";
            string NIT = "NIT";
            string SG = "SG";

            string rawOriginal = inputData;

            // Tách theo các segment bắt đầu bởi "ID:" để tránh lẫn barcode giữa các mẫu
            var idMatches = Regex.Matches(rawOriginal, @"ID\s*:?\s*(\d+)");
            var resultsList = new List<object>();

            if (idMatches.Count > 0)
            {
                for (int s = 0; s < idMatches.Count; s++)
                {
                    int start = idMatches[s].Index;
                    int end = (s + 1 < idMatches.Count) ? idMatches[s + 1].Index : rawOriginal.Length;
                    string segRaw = rawOriginal.Substring(start, end - start);

                    string segInput = segRaw.Replace(" ", "^");
                    segInput = Regex.Replace(segInput, @"\s*\n\s*", "").Trim();

                    string DataToConvert = "Resuilt:\n";
                    string analyzer_code = "device_code:  ";
                    string barcode_id = "barcode_id:  ";
                    string SG_Data = "";
                    string NIT_Data = "";
                    string pH_Data = "";
                    string PRO_Data = "";
                    string GLU_Data = "";
                    string KET_Data = "";
                    string UBG_data = "";
                    string BIL_Data = "";
                    string BLD_Data = "";
                    string LEU_Data = "";

                    for (int i = 0; i <= segInput.Length - 3; i++)
                    {
                        string substring = segInput.Substring(i, 3);
                        string substring2 = segInput.Substring(i, 2);
                        if (substring.Contains("Seq"))
                        {
                            string result1 = segInput.Substring(1, i - 1);
                            result1 = result1.Replace("^", " ");
                            analyzer_code += result1 + "\n";
                        }
                        if (substring.Contains(BLD))
                        {
                            BLD_Data = "lis_lab_indicator_id:  " + BLD + "  " + FindData(segInput.Substring(i + 3, Math.Min(20, segInput.Length - (i + 3))), 3) + "\n";
                        }
                        if (substring.Contains(BIL))
                        {
                            BIL_Data = "lis_lab_indicator_id:  " + BIL + "  " + FindData(segInput.Substring(i + 3, Math.Min(20, segInput.Length - (i + 3))), 3) + "\n";
                        }
                        if (substring.Contains(UBG))
                        {
                            UBG_data = "lis_lab_indicator_id:  " + UBG + "  " + FindData(segInput.Substring(i + 3, Math.Min(20, segInput.Length - (i + 3))), 4) + "\n";
                        }
                        if (substring.Contains(KET))
                        {
                            KET_Data = "lis_lab_indicator_id:  " + KET + "  " + FindData(segInput.Substring(i + 3, Math.Min(20, segInput.Length - (i + 3))), 3) + "\n";
                        }
                        if (substring.Contains(GLU))
                        {
                            GLU_Data = "lis_lab_indicator_id:  " + GLU + "  " + FindData(segInput.Substring(i + 3, Math.Min(20, segInput.Length - (i + 3))), 4) + "\n";
                        }
                        if (substring.Contains(PRO))
                        {
                            PRO_Data = "lis_lab_indicator_id:  " + PRO + "  " + FindData(segInput.Substring(i + 3, Math.Min(20, segInput.Length - (i + 3))), 3) + "\n";
                        }
                        if (substring2.Contains(pH))
                        {
                            pH_Data = "lis_lab_indicator_id:  " + pH + "  " + FindData(segInput.Substring(i + 3, Math.Min(20, segInput.Length - (i + 3))), 2) + "\n";
                        }
                        if (substring.Contains(NIT))
                        {
                            NIT_Data = "lis_lab_indicator_id:  " + NIT + "  " + FindData(segInput.Substring(i + 3, Math.Min(20, segInput.Length - (i + 3))), 3) + "\n";
                        }
                        if (substring2.Contains(SG))
                        {
                            SG_Data = "lis_lab_indicator_id:  " + SG + "  " + FindData(segInput.Substring(i + 3, Math.Min(20, segInput.Length - (i + 3))), 5) + "\n";
                        }
                        if (substring.Contains(LEU))
                        {
                            LEU_Data = "lis_lab_indicator_id:  " + LEU + "  " + FindData(segInput.Substring(i + 3, Math.Min(20, segInput.Length - (i + 3))), 3) + "\n";
                        }
                    }

                    DataToConvert += analyzer_code + barcode_id + SG_Data + NIT_Data + pH_Data + PRO_Data + GLU_Data + KET_Data + UBG_data + BIL_Data + BLD_Data + LEU_Data;
                    string input = DataToConvert;

                    var barcodeIdRegex = new Regex(@"barcode_id:\s+(\d+)");
                    string barcodeId = barcodeIdRegex.Match(input).Groups[1].Value;
                    var idMatch = Regex.Match(segRaw, @"ID\s*:?\s*(\d+)");
                    if (idMatch.Success)
                    {
                        barcodeId = idMatch.Groups[1].Value;
                    }

                    var regex = new Regex(@"lis_lab_indicator_id:\s+(\S+)\s+(\S+)");
                    var result = new
                    {
                        results = new
                        {
                            barcode = barcodeId,
                            device_code = deviceName,
                            updated_at = DateTimeOffset.UtcNow.ToUnixTimeSeconds(),
                            data = new List<Dictionary<string, string>>()
                        }
                    };

                    foreach (Match match in regex.Matches(input))
                    {
                        result.results.data.Add(new Dictionary<string, string>
                        {
                            { "lis_lab_indicator_id", match.Groups[1].Value },
                            { "lab_indicator_value", match.Groups[2].Value },
                        });
                    }

                    resultsList.Add(result);
                }
            }
            else
            {
                // Fallback: xử lý như logic cũ trên toàn chuỗi (hiếm khi dùng)
                string segRaw = rawOriginal;
                string segInput = segRaw.Replace(" ", "^");
                segInput = Regex.Replace(segInput, @"\s*\n\s*", "").Trim();

                string DataToConvert = "Resuilt:\n";
                string analyzer_code = "device_code:  ";
                string barcode_id = "barcode_id:  ";
                string SG_Data = "";
                string NIT_Data = "";
                string pH_Data = "";
                string PRO_Data = "";
                string GLU_Data = "";
                string KET_Data = "";
                string UBG_data = "";
                string BIL_Data = "";
                string BLD_Data = "";
                string LEU_Data = "";

                for (int i = 0; i <= segInput.Length - 3; i++)
                {
                    string substring = segInput.Substring(i, 3);
                    string substring2 = segInput.Substring(i, 2);
                    if (substring.Contains("Seq"))
                    {
                        string result1 = segInput.Substring(1, i - 1);
                        result1 = result1.Replace("^", " ");
                        analyzer_code += result1 + "\n";
                    }
                    if (substring.Contains(BLD))
                    {
                        BLD_Data = "lis_lab_indicator_id:  " + BLD + "  " + FindData(segInput.Substring(i + 3, Math.Min(20, segInput.Length - (i + 3))), 3) + "\n";
                    }
                    if (substring.Contains(BIL))
                    {
                        BIL_Data = "lis_lab_indicator_id:  " + BIL + "  " + FindData(segInput.Substring(i + 3, Math.Min(20, segInput.Length - (i + 3))), 3) + "\n";
                    }
                    if (substring.Contains(UBG))
                    {
                        UBG_data = "lis_lab_indicator_id:  " + UBG + "  " + FindData(segInput.Substring(i + 3, Math.Min(20, segInput.Length - (i + 3))), 4) + "\n";
                    }
                    if (substring.Contains(KET))
                    {
                        KET_Data = "lis_lab_indicator_id:  " + KET + "  " + FindData(segInput.Substring(i + 3, Math.Min(20, segInput.Length - (i + 3))), 3) + "\n";
                    }
                    if (substring.Contains(GLU))
                    {
                        GLU_Data = "lis_lab_indicator_id:  " + GLU + "  " + FindData(segInput.Substring(i + 3, Math.Min(20, segInput.Length - (i + 3))), 4) + "\n";
                    }
                    if (substring.Contains(PRO))
                    {
                        PRO_Data = "lis_lab_indicator_id:  " + PRO + "  " + FindData(segInput.Substring(i + 3, Math.Min(20, segInput.Length - (i + 3))), 3) + "\n";
                    }
                    if (substring2.Contains(pH))
                    {
                        pH_Data = "lis_lab_indicator_id:  " + pH + "  " + FindData(segInput.Substring(i + 3, Math.Min(20, segInput.Length - (i + 3))), 2) + "\n";
                    }
                    if (substring.Contains(NIT))
                    {
                        NIT_Data = "lis_lab_indicator_id:  " + NIT + "  " + FindData(segInput.Substring(i + 3, Math.Min(20, segInput.Length - (i + 3))), 3) + "\n";
                    }
                    if (substring2.Contains(SG))
                    {
                        SG_Data = "lis_lab_indicator_id:  " + SG + "  " + FindData(segInput.Substring(i + 3, Math.Min(20, segInput.Length - (i + 3))), 5) + "\n";
                    }
                    if (substring.Contains(LEU))
                    {
                        LEU_Data = "lis_lab_indicator_id:  " + LEU + "  " + FindData(segInput.Substring(i + 3, Math.Min(20, segInput.Length - (i + 3))), 3) + "\n";
                    }
                }

                DataToConvert += analyzer_code + barcode_id + SG_Data + NIT_Data + pH_Data + PRO_Data + GLU_Data + KET_Data + UBG_data + BIL_Data + BLD_Data + LEU_Data;
                string input = DataToConvert;
                var idMatch = Regex.Match(segRaw, @"ID\s*:?\s*(\d+)");
                string barcodeId = idMatch.Success ? idMatch.Groups[1].Value : "";

                var regex = new Regex(@"lis_lab_indicator_id:\s+(\S+)\s+(\S+)");
                var result = new
                {
                    results = new
                    {
                        barcode = barcodeId,
                        device_code = deviceName,
                        updated_at = DateTimeOffset.UtcNow.ToUnixTimeSeconds(),
                        data = new List<Dictionary<string, string>>()
                    }
                };

                foreach (Match match in regex.Matches(input))
                {
                    result.results.data.Add(new Dictionary<string, string>
                    {
                        { "lis_lab_indicator_id", match.Groups[1].Value },
                        { "lab_indicator_value", match.Groups[2].Value },
                    });
                }
                resultsList.Add(result);
            }

            return JsonConvert.SerializeObject(resultsList, Newtonsoft.Json.Formatting.Indented);
        }
    }
}
