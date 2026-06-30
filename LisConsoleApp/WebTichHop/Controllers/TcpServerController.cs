using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;
using System.Collections.Generic;
using System.Threading.Tasks;
using WebTichHop.Services;
using WebTichHop.Ultils;

namespace Tcp_Server_Api.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class TcpServerController : ControllerBase
    {
        private readonly TcpServerManager _tcpServerManager;
        private readonly AutoConnectManager _autoConnectManager;

        private readonly ILogger<TcpServerController> _logger;
        private static string _latestData = "No data received";
        public static bool _isServerRunning { get; set; } = false;
        private readonly DictionaryLogger _dictionaryLogger;
        //khai báo logger để log dữ liệu
        Custom_Logger loggerTCPServerControl = new Custom_Logger();
        //private string dataLogPath = @".\DataLogTcpServer\Data.log";

        string TAG = "TCP Server API:";

        public TcpServerController(TcpServerManager tcpServerManager, ILogger<TcpServerController> logger, AutoConnectManager autoConnectManager)
        {
            _autoConnectManager = autoConnectManager;
            _tcpServerManager = tcpServerManager;
            _tcpServerManager.DataReceived += (sender, data) =>
            {
                _latestData = data;
            };
            _dictionaryLogger = new DictionaryLogger();
            _autoConnectManager = autoConnectManager;

        }

        [HttpPost("listen")]
        public IActionResult Configure([FromBody] TcpServerConfig config)
        {
            //  _autoConnectManager.ConnectFromServerDeviceLog();
            loggerTCPServerControl.LogSystem("info", TAG + "API listen called!");

            if (_isServerRunning)
            {
                loggerTCPServerControl.LogSystem("error", TAG + $"Workstation is already running (listen analyzer). Please stop it before reconfiguring.");
                return BadRequest(new { message = "Workstation is still listening to Analyzer" });
            }
            try
            {
                _tcpServerManager.Configure(config.Ports);
                _tcpServerManager.Start();
                _isServerRunning = true;
                loggerTCPServerControl.LogSystem("info", TAG + $"Workstation listen Analyzer on port {string.Join(", ", config.Ports)} successfully");
                return Ok(new { message = $"Workstation listen Analyzer on port {string.Join(", ", config.Ports)} successfully" });
            }
            catch (System.Exception ex)
            {
                loggerTCPServerControl.LogSystem("error", TAG + $"Error: {ex} || Error message: {ex.Message}");
                return StatusCode(500, new { message = $"Error: {ex} || Error message: {ex.Message}" });
            }
        }
        [HttpPost("stop")]
        public IActionResult StopServer()
        {
            loggerTCPServerControl.LogSystem("info", TAG + "API stop called!");
            if (!_isServerRunning)
            {
                loggerTCPServerControl.LogSystem("info", TAG + "workstation is not listening to Analyzer");
                return BadRequest(new { message = "Workstation is not listening to Analyzer" });
            }
            try
            { 
                _tcpServerManager.Stop();
                _isServerRunning = false;
                _dictionaryLogger.ClearTcpServerLog();
                return Ok(new { message = "Server stopped successfully." });
            }
            catch (System.Exception ex)
            {
                loggerTCPServerControl.LogSystem("error", TAG + $"Error: {ex} || Error message: {ex.Message}");
                return StatusCode(500, new { message = $"Error: {ex} || Error message: {ex.Message}" });
            }
        }

        [HttpPost("write")]
        public async Task<IActionResult> WriteMessage([FromBody] WriteMessageRequest request)
        {
            loggerTCPServerControl.LogSystem("info", TAG + "API write called!");


            if (!_isServerRunning)
            {
                loggerTCPServerControl.LogSystem("info", TAG + "workstation is not listening to Analyzer");
                return BadRequest(new { message = "Server is not running." });
            }
            try
            {
                await _tcpServerManager.Write(request.Message, request.Server);
                loggerTCPServerControl.LogSystem("info", TAG + "Message sent to all connected Analyzer.");
                return Ok(new { message = "Message sent to all connected Analyzers." });
            }
            catch (System.Exception ex)
            {
                loggerTCPServerControl.LogSystem("error", TAG + $"Error: {ex} || Error message: {ex.Message}");
                return StatusCode(500, new { message = $"Error: {ex} || Error message: {ex.Message}" });
            }
        }
    }



    public class TcpServerConfig
    {
        public List<int> Ports { get; set; }
    }

    public class WriteMessageRequest
    {
        public string Server { get; set; }
        public string Message { get; set; }
        
    }
    public class DeviceInfo
    {
        public string Ip { get; set; }
        public string DeviceName { get; set; }
    }

}
