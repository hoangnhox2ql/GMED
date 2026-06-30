using Microsoft.AspNetCore.Http;
using System.Net.Security;
using System.Net;
using System.Text;
using WebTichHop.Ultils;
using System.Drawing;
using static System.Net.WebRequestMethods;
using System.IO;
using File = System.IO.File;
using static System.Runtime.InteropServices.JavaScript.JSType;

namespace WebTichHop.Services
{
    public class HttpReturnResuilt
    {
        //khai báo logger để log dữ liệu
        Custom_Logger Httplogger = new Custom_Logger();
        string TAG = "HTTP: ";
        string linkfile = "";
        string API_Server = "";
        string lablisttest = "";
        string key = "";
        public void SetAPI_Server()
        {
            string linkfile = Httplogger.RetLinkFile();
            try
            {
                var lines = File.ReadAllLines(linkfile);
                if (lines.Length >= 1)
                {
                    API_Server = lines[0]?.Trim() ?? string.Empty; // Metrics/results endpoint
                }
                if (lines.Length >= 2)
                {
                    key = lines[1]?.Trim() ?? string.Empty;
                }
                // Parse optional labeled endpoints from all lines (index 0+)
                for (int i = 0; i < lines.Length; i++)
                {
                    var ln = lines[i] ?? string.Empty;
                    if (ln.StartsWith("Patient_Info:", StringComparison.OrdinalIgnoreCase))
                    {
                        lablisttest = ln.Substring("Patient_Info:".Length).Trim(); // patient info endpoint for TSREQ
                    }
                    // Keep possibility to extend more labels later without impacting API_Server
                }
                // Commented out redundant console logging to restrict terminal output to a single point
                // Console.WriteLine("API_Server:" + API_Server + ", Patient_Info:" + lablisttest);
            }
            catch (Exception ex)
            {
                // Console.WriteLine("Error API Server:" + $"{ex}||||{ex.Message}");
                Console.WriteLine("Error API Server:" + $"{ex.Message}");
            }
        }

        public async Task SendDataToServer(string data)
        {
            SetAPI_Server();
            Httplogger.LogSystem("info", TAG + "API server: " + API_Server);
            if (string.IsNullOrWhiteSpace(API_Server))
            {
                Httplogger.LogSystem("error", TAG + "API server endpoint is empty. Please configure line 1 in APIConfig.txt");
                return;
            }

            // Dữ liệu cần gửi (dạng JSON)
            string jsonData = data;
            // Console.WriteLine(jsonData);

            // Tạo HTTP client và thiết lập timeout
            using (HttpClient client = new HttpClient())
            {
                try
                {
                    // Commented out redundant console logging to restrict terminal output to a single point
                    // Console.WriteLine("Send to serrver!");
                    // Thiết lập timeout là 5 giây
                    client.Timeout = TimeSpan.FromSeconds(5);

                    // Thêm header cho yêu cầu
                    client.DefaultRequestHeaders.Add("api-key", $"{key}");

                    // Thiết lập nội dung HTTP request
                    var content = new StringContent(jsonData, Encoding.UTF8, "application/json");

                    // Gửi request POST tới URL
                    HttpResponseMessage response = await client.PostAsync(API_Server, content);

                    // Đọc phản hồi từ server
                    string responseString = await response.Content.ReadAsStringAsync();

                    // Đọc mã trạng thái và nội dung phản hồi từ server
                    int statusCode = (int)response.StatusCode; // Lấy mã trạng thái

                    if (statusCode == 201 || statusCode == 200)
                    {
                        Httplogger.LogSystem("info", TAG + $"{statusCode}: {responseString}");
                    }
                    else
                    {
                        Httplogger.LogSystem("error", TAG + $"Error {statusCode}: {responseString}");
                    }
                }
                catch (TaskCanceledException)
                {
                    // Nếu timeout xảy ra
                    Httplogger.LogSystem("error", TAG + $"Error: Timeout!");
                }
                catch (HttpRequestException httpEx)
                {
                    // Nếu có lỗi kết nối (ví dụ: không thể kết nối đến server)
                    Httplogger.LogSystem("error", TAG + $"Error: {httpEx} || Error message: {httpEx.Message}");
                }
                catch (Exception ex)
                {
                    // Xử lý lỗi
                    //Console.WriteLine($"Lỗi: {ex.Message}");
                    Httplogger.LogSystem("error", TAG + $"Error: {ex} || Error message: {ex.Message}" );
                }
            }
        }
        public async Task SendDeviceToServer(string device)
        {
            SetAPI_Server();
            Httplogger.LogSystem("info", TAG + "Lab list: " + lablisttest);
            if (string.IsNullOrWhiteSpace(lablisttest))
            {
                Httplogger.LogSystem("error", TAG + "Patient_Info endpoint is empty. Please add 'Patient_Info: <url>' to APIConfig.txt");
                return;
            }

            // Dữ liệu cần gửi (dạng JSON)
            string jsonData = device;
            // Console.WriteLine(jsonData);

            // Tạo HTTP client và thiết lập timeout
            using (HttpClient client = new HttpClient())
            {
                try
                {
                    // Commented out redundant console logging to restrict terminal output to a single point
                    // Console.WriteLine("Send to serrver!");
                    // Thiết lập timeout là 5 giây
                    client.Timeout = TimeSpan.FromSeconds(5);

                    // Thêm header cho yêu cầu
                    client.DefaultRequestHeaders.Add("api-key", $"{key}");

                    // Thiết lập nội dung HTTP request
                    var content = new StringContent(jsonData, Encoding.UTF8, "application/json");

                    // Gửi request POST tới URL
                    HttpResponseMessage response = await client.PostAsync(lablisttest, content);

                    // Đọc phản hồi từ server
                    string responseString = await response.Content.ReadAsStringAsync();

                    // Đọc mã trạng thái và nội dung phản hồi từ server
                    int statusCode = (int)response.StatusCode; // Lấy mã trạng thái

                    if (statusCode == 201 || statusCode == 200)
                    {
                        Httplogger.LogSystem("info", TAG + $"{statusCode}: {responseString}");
                    }
                    else
                    {
                        Httplogger.LogSystem("error", TAG + $"Error {statusCode}: {responseString}");
                    }
                }
                catch (TaskCanceledException)
                {
                    // Nếu timeout xảy ra
                    Httplogger.LogSystem("error", TAG + $"Error: Timeout!");
                }
                catch (HttpRequestException httpEx)
                {
                    // Nếu có lỗi kết nối (ví dụ: không thể kết nối đến server)
                    Httplogger.LogSystem("error", TAG + $"Error: {httpEx} || Error message: {httpEx.Message}");
                }
                catch (Exception ex)
                {
                    // Xử lý lỗi
                    //Console.WriteLine($"Lỗi: {ex.Message}");
                    Httplogger.LogSystem("error", TAG + $"Error: {ex} || Error message: {ex.Message}");
                }
            }
        }

        // New: send and return server response string for TSREQ flow
        public async Task<string?> SendDeviceToServerReturn(string device)
        {
            SetAPI_Server();
            Httplogger.LogSystem("info", TAG + "Lab list: " + lablisttest);
            if (string.IsNullOrWhiteSpace(lablisttest))
            {
                Httplogger.LogSystem("error", TAG + "Patient_Info endpoint is empty. Please add 'Patient_Info: <url>' to APIConfig.txt");
                return null;
            }

            using (HttpClient client = new HttpClient())
            {
                try
                {
                    client.Timeout = TimeSpan.FromSeconds(5);
                    client.DefaultRequestHeaders.Add("api-key", $"{key}");

                    var content = new StringContent(device, Encoding.UTF8, "application/json");
                    HttpResponseMessage response = await client.PostAsync(lablisttest, content);

                    string responseString = await response.Content.ReadAsStringAsync();
                    int statusCode = (int)response.StatusCode;

                    if (statusCode == 201 || statusCode == 200)
                    {
                        Httplogger.LogSystem("info", TAG + $"{statusCode}: {responseString}");
                        return responseString;
                    }
                    else
                    {
                        Httplogger.LogSystem("error", TAG + $"Error {statusCode}: {responseString}");
                        return null;
                    }
                }
                catch (TaskCanceledException)
                {
                    Httplogger.LogSystem("error", TAG + $"Error: Timeout!");
                    return null;
                }
                catch (HttpRequestException httpEx)
                {
                    Httplogger.LogSystem("error", TAG + $"Error: {httpEx} || Error message: {httpEx.Message}");
                    return null;
                }
                catch (Exception ex)
                {
                    Httplogger.LogSystem("error", TAG + $"Error: {ex} || Error message: {ex.Message}");
                    return null;
                }
            }
        }
    }
}
