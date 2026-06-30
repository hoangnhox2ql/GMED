// See https://aka.ms/new-console-template for more information
using System;

using System.Net.NetworkInformation;
using System.Net.Sockets;

using System;
using System.Net;
using System.Text;
using static System.Net.WebRequestMethods;
using System.Globalization;
using System.Text.Json;
using System.Diagnostics.Eventing.Reader;



class Program
{
    string PathFile = @"../APIConfig.txt";
    // get ipv4 of local computer
    static string GetLocalIPv44(NetworkInterfaceType _type)
    {
        string output = "";
        foreach (NetworkInterface item in NetworkInterface.GetAllNetworkInterfaces())
        {
            if (item.NetworkInterfaceType == _type && item.OperationalStatus == OperationalStatus.Up)
            {
                foreach (UnicastIPAddressInformation ip in item.GetIPProperties().UnicastAddresses)
                {
                    if (ip.Address.AddressFamily == AddressFamily.InterNetwork)
                    {
                        output = ip.Address.ToString();
                    }
                }
            }
        }
        return output;
    }

    //send data to server
    string UrlSave = "";
    private async Task SendIpToServer(string UrlServer, string Location, string IpWorstation, bool SSL, string key)
    {
    
        string url = "";
        string api = "/api/console/workstations/";
        if (SSL == true)
        {
            url = "https://" + UrlServer + api;       // "http://192.168.88.129:8080/api";
            UrlSave = "https://" + UrlServer;
        }
        else
        {
            url = "http://" + UrlServer + api;       // "http://192.168.88.129:8080/api";
            UrlSave = "http://" + UrlServer;
        }
        // Dữ liệu cần gửi (dạng JSON)
        string jsonData = $"{{ \"name\": \"{Location}\", \"workstation_link\": \"{IpWorstation}\"}}";
        Console.WriteLine(jsonData);
    
        //LabelCheck.Text = url+ "\n" + jsonData;.
        // StatusLabel.Enabled = true;
        // Tạo HTTP client và thiết lập timeout
        using (HttpClient client = new HttpClient())
        {
            try
            {
    
                // Thiết lập timeout là 5 giây
                client.Timeout = TimeSpan.FromSeconds(5);
    
                // Thêm header cho yêu cầu
                client.DefaultRequestHeaders.Add("api-key", $"{key}");
    
                // Thiết lập nội dung HTTP request
                var content = new StringContent(jsonData, Encoding.UTF8, "application/json");
    
                // Gửi request POST tới URL
                HttpResponseMessage response = await client.PostAsync(url, content);
    
                // Đọc phản hồi từ server
                string responseString = await response.Content.ReadAsStringAsync();
    
                // Đọc mã trạng thái và nội dung phản hồi từ server
                int statusCode = (int)response.StatusCode; // Lấy mã trạng thái
                if (statusCode == 201 || statusCode == 200)
                {
                    // StatusLabel.ForeColor = Color.Black;
                    // StatusLabel.Text = "Send to server success!";
                    Console.WriteLine (statusCode + "| Request to server success!");
                }
                else
                {
                    // StatusLabel.ForeColor = Color.Red;
                    string errorMessage = $"Error {statusCode}:\n {responseString}";
                    // StatusLabel.Text = errorMessage;
                    //doan nay se doi mau chu sau
                    Console.WriteLine (statusCode + "| errorMessage");
                }
                Console.WriteLine ("Running hehehe!!!!!!!");
            }
            catch (TaskCanceledException)
            {
                // Nếu timeout xảy ra
                // StatusLabel.ForeColor = Color.Red;
                // StatusLabel.Text = "Server Time out";
                string errorMessage = "Server Time out";
                // StatusLabel.Text = errorMessage;
                Console.WriteLine (errorMessage);
            }
            catch (HttpRequestException httpEx)
            {
                // Nếu có lỗi kết nối (ví dụ: không thể kết nối đến server)
                // StatusLabel.ForeColor = Color.Red;
                // StatusLabel.Text = "Connection error: " + httpEx.Message;
                // string errorMessage = StatusLabel.Text;
                // StatusLabel.Text = errorMessage;
                Console.WriteLine ($"Error: {httpEx}");
            }
            catch (Exception ex)
            {
                // Xử lý lỗi
                string errorMessage = $"Lỗi: {ex.Message}";
                // StatusLabel.Text = errorMessage;
                Console.WriteLine ($"Error: {errorMessage}");
            }
        }
    }
    
    static void Main()
    {
        Program program_instace = new Program();
        // while (true)
        // {
            // Console.WriteLine ("pls enter your type's connection.\n==>If it is Wifi, enter \"wifi\".\n==>If it is Ethernet, enter \"ethernet\"");
            // Console.Write ("Enter your type connection: ");
            // string type_connect = Console.ReadLine();
            string my_ip = "";
            Console.Write ("Enter Your IP:PORT: ");
            my_ip = Console.ReadLine ();
            // if (type_connect == "wifi")
            // {
            //   my_ip = GetLocalIPv44(NetworkInterfaceType.Wireless80211);
            //   Console.WriteLine ("your ipv4 is: " + my_ip);
            // }
            // if (type_connect == "ethernet")
            // {
            //   my_ip = GetLocalIPv44(NetworkInterfaceType.Ethernet);
            //   Console.WriteLine ("your ipv4 is: " + my_ip);
            // }
            Console.Write ("Enter your location: ");
            string location = Console.ReadLine();
            Console.Write ("Enter your Key: ");
            string key = Console.ReadLine();
            Console.Write ("Enter your server adrr: ");
            string ip_server = Console.ReadLine();
            Console.Write ("Do you want to use SSL? [y/n]: ");
            string yes_or_no = Console.ReadLine();
            bool SSL = true;
            if (yes_or_no == "y")
            {
                SSL = true;
            }
            else
            {
                SSL = false;
            }

            Console.WriteLine ("\n=============================================\nchecking information:");
            Console.WriteLine (my_ip);
            Console.WriteLine (location);
            Console.WriteLine (key);
            Console.WriteLine (ip_server);
            Console.WriteLine (yes_or_no);
            Console.WriteLine (SSL);

            Console.WriteLine ("Confirm your information [y/n]: ");
            string confirm = Console.ReadLine();
            program_instace.SendIpToServer(ip_server, location, my_ip, SSL, key).Wait();
            System.IO.File.WriteAllText(program_instace.PathFile, program_instace.UrlSave + "/api/console/test-results/" + $"\n{key}");

            //SendIpToServer(string UrlServer, string Location, string IpWorstation, bool SSL)
            
        // }

    }
}






















