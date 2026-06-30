using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;

using WebTichHop;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging;
using System.IO.Ports;
using System.Threading.Tasks;
using WebTichHop.Ultils;

using System.IO;
using Tcp_Server_Api.Controllers;

//cài ở Nuget
using NLog;
using NLog.Config;
using NLog.Targets;
using WebTichHop.Services;
using System.Linq;


namespace WebTichHop.Controllers
{
    [Route("api/configsys")]
    [ApiController]
    public class SystemConfig : ControllerBase
    {

        private readonly DeviceList deviceList;
        //khai báo logger để log dữ liệu
        Custom_Logger loggerGetlink = new Custom_Logger();
        private readonly DictionaryLogger _dictionaryLogger;

        public SystemConfig(DeviceList _deviceList)
        {
            deviceList = _deviceList;
            _dictionaryLogger = new DictionaryLogger();
        }

        string TAG = "Getlink SaveFile API: ";


        //sử dụng để CHECK API RUNNING CHƯA
        [HttpGet("status")]
        public IActionResult Get()
        {
            try
            {
                loggerGetlink.LogSystem("info", TAG + "API Get status is called!");
                return Ok(new { message = $"API is running" });
            }
            catch (Exception ex)
            {
                loggerGetlink.LogSystem("error", TAG + $"Error: {ex} || Error message: {ex.Message}");
                return StatusCode(500, new { error = "Internal Server Error", details = ex.Message });
            }
        }

        //Khởi dạo danh sách các thiết bị kèm theo đó là thông số IP:PORT và tên của thiết bị đó trong hệ thống
        [HttpPost("tcp/listdevice")]
        public IActionResult APIListDeviceByIP([FromBody] ListDeviceTcpConfig config)
        {
            loggerGetlink.LogSystem("info", TAG + "API tcp/listdevice is called!");
            try
            {
                if (deviceList.ListDeviceByIP(config.IP, config.DeviceName, config.check))
                {
                    loggerGetlink.LogSystem("info", TAG + "List new Analyzer TCP ok!");
                    _dictionaryLogger.SaveDeviceInfoToFile(config.IP, config.DeviceName, config.check);
                    return Ok(new { message = $"Success" });
                }
                loggerGetlink.LogSystem("error", TAG + "Error while list new Analyzer TCP!");
                return BadRequest(new { message = $"Failed" });
            }
            catch (System.Exception ex)
            {
                loggerGetlink.LogSystem("error", TAG + $"Error: {ex} || Error message: {ex.Message}");
                return StatusCode(500, new { message = "Internal Server Error", details = ex.Message });
            }
        }
        //Khởi dạo danh sách các thiết bị kèm theo đó là thông số của COM và tên của thiết bị đó trong hệ thống
        [HttpPost("serial/listdevice")]
        public IActionResult APIListDevceByCOM([FromBody] SerialPortConfig config)
        {
            loggerGetlink.LogSystem("info", TAG + "API serial/listdevice is called!");
            try
            {
                if (deviceList.ListDevceByCOM(config.PortName, config.BaudRate, config.Parity, config.DataBits, config.StopBits, config.DeviceName, config.check))
                {
                    Console.WriteLine($"config.check: {config.check}");
                    loggerGetlink.LogSystem("info", TAG + "List new Analyzer Serial ok!");
                    return Ok(new { message = $"Success" });
                }

                // Return a response if the condition is not met
                loggerGetlink.LogSystem("info", TAG + $"Failed to configure port {config.PortName}.");
                return BadRequest(new { message = $"Failed" });
            }
            catch (Exception ex)
            {
                loggerGetlink.LogSystem("error", TAG + $"Error: {ex} || Error message: {ex.Message}");
                return StatusCode(500, new { message = "Internal Server Error", details = ex.Message });
            }
        }

    }

    public class ListDeviceTcpConfig
    {
        public string IP { get; set; }
        public string DeviceName { get; set; }
        public bool check { get; set; } = true;
    }

    public class SerialPortConfig
    {
        public string PortName { get; set; } = "COM4";
        public int BaudRate { get; set; } = 9600;
        public Parity Parity { get; set; } = Parity.None;
        public int DataBits { get; set; } = 8;
        public StopBits StopBits { get; set; } = StopBits.One;
        public string DeviceName { get; set; } = "DefautlDevice";
        public bool check { get; set; } = true;
    }

    // ! Class này không thấy được sử dụng nữa - có thể xóa?
    public class SaveFileConfig
    {
        public string LinkUsr { get; set; }
        public string LinkDevice { get; set; }
    }


}