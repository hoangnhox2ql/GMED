using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;
using System.Collections.Generic;
using WebTichHop.Services;
using WebTichHop.Ultils;

namespace Tcp_Ip_Api.Controllers
{
    [ApiController]
    [Route("api/tcp")]
    public class TcpIpController : ControllerBase
    {
        string TAG = "TCP Client API :";
        private readonly TcpIpManager _tcpIpManager;
        //khai báo logger để log dữ liệu
        Custom_Logger loggerTCPIPControl = new Custom_Logger();
        private readonly DictionaryLogger _dictionaryLogger;

        public TcpIpController(ILogger<TcpIpManager> logger)
        {
            _tcpIpManager = new TcpIpManager(logger);
            _dictionaryLogger = new DictionaryLogger();
        }

        [HttpPost("connect")]
        public IActionResult Connect([FromBody] ServerDetails serverDetails)
        {
            loggerTCPIPControl.LogSystem("info", TAG + "API connect called!");
            if (!Dictionary_custorm.TCPDictionary.ContainsKey(serverDetails.Server))
            {
                Dictionary_custorm.TCPDictionary[serverDetails.Server] = new TCP_Infor
                {
                    IP = serverDetails.Server,
                    Port = serverDetails.Port
                };
            }
            else
            {
                // Update the port if it already exists
                Dictionary_custorm.TCPDictionary[serverDetails.Server].Port = serverDetails.Port;
            }

            try
            {
                // Tạo đối tượng thông tin thiết bị
                var deviceInfo = new TCP_Infor
                {
                    IP = serverDetails.Server,
                    Port = serverDetails.Port
                };

                // Thử kết nối bằng TcpIpManager
                if (_tcpIpManager.Connect(server: serverDetails.Server, port: serverDetails.Port))
                {
                    _dictionaryLogger.RemoveTcpClientLogByDeviceName(_tcpIpManager.namedevicetodel);

                    loggerTCPIPControl.LogSystem("info", TAG + "Connect successfully!");

                    _dictionaryLogger.LogTcpClientDictionary(deviceInfo);

                    return StatusCode(200, new { success = true, message = $"Connected to Analyzer success!" });
                }
                else
                {
                    loggerTCPIPControl.LogSystem("error", TAG + "Connect failed!");
                    return BadRequest(new { success = false, message = $"Already connected to Analyzer" });
                }
            }
            catch (Exception ex)
            {
                loggerTCPIPControl.LogSystem("error", TAG + $"Error: {ex} || Error message: {ex.Message}");
                return StatusCode(400, new { success = false, message = $"Failed to connect to Analyzer!" });
            }
        }



        [HttpPost("disconnect")]
        public IActionResult Disconnect([FromBody] ServerDetails serverDetails)
        {
            loggerTCPIPControl.LogSystem("info", TAG + "API disconnect called!");
            try
            {
                _tcpIpManager.Disconnect(serverDetails.Server, serverDetails.Port);
                loggerTCPIPControl.LogSystem("info", TAG + $"Disconnect Analyzer {serverDetails.Server} is done");
                return Ok(new { message = $"Disconnected from Analyzers {serverDetails.Server}:{serverDetails.Port}" });
            }
            catch (System.Exception ex)
            {
                loggerTCPIPControl.LogSystem("error", TAG + $"Error: {ex} || Error message: {ex.Message}");
                return StatusCode(500, new { message = $"Error: {ex} || Error message: {ex.Message}" });
            }
            
        }

        [HttpPost("send")]
        public async Task<IActionResult> SendMessage([FromBody] MessageDetails messageDetails)
        {
            loggerTCPIPControl.LogSystem("info", TAG + "API send called!");
            if (string.IsNullOrEmpty(messageDetails.Message))
            {
                loggerTCPIPControl.LogSystem("error", TAG + $"Error: Message is empty!");
                return BadRequest(new { message = "Message cannot be empty." });
            }
            try
            {
                bool success = await _tcpIpManager.SendMessage(messageDetails.Server, messageDetails.Port, messageDetails.Message);
                if (success)
                {
                    loggerTCPIPControl.LogSystem("info", TAG + "Send message successfuly!");
                    return Ok(new { message = $"Message sent success: {messageDetails.Message}" });
                }
                loggerTCPIPControl.LogSystem("error", TAG + "Error while send message to Analyzer!");
                return BadRequest(new { message = $"Error while send message to Analyzer!" });
            }
            catch (System.Exception ex)
            {
                loggerTCPIPControl.LogSystem("error", TAG + $"Error: {ex} || Error message: {ex.Message}");
                return StatusCode(500, new { message = $"Error sending message: {ex.Message}" });
            }
        }
    }

    public class ServerDetails
    {
        public string Server { get; set; } = string.Empty;
        public int Port { get; set; }
    }

    public class MessageDetails
    {
        public string Server { get; set; } = string.Empty;
        public int Port { get; set; }
        public string Message { get; set; } = string.Empty;
    }
}
