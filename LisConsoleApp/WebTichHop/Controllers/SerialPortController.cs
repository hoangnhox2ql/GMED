using Microsoft.AspNetCore.Mvc;
using WebTichHop.Services;
using WebTichHop.Ultils;

namespace WebTichHop.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class SerialPortController : ControllerBase
    {
        private readonly string TAG = "Serial Controller: ";
        private readonly Custom_Logger loggerSerialControl = new Custom_Logger();
        private readonly DictionaryLogger _dictionaryLogger;
        private readonly SerialPortManager _serialPortManager;
        private bool Check { get; set; }

        public SerialPortController(SerialPortManager serialPortManager, ILogger<SerialPortController> logger)
        {
            _serialPortManager = serialPortManager;
            _serialPortManager.DataReceived += (sender, data) =>
            {
                loggerSerialControl.LogSystem("info", TAG + data);
            };
            _dictionaryLogger = new DictionaryLogger();
            Check = false;
        }

        public class PortRequest
        {
            public string PortName { get; set; }
        }

        public class WriteRequest
        {
            public string PortName { get; set; }
            public string Message { get; set; }
        }

        [HttpPost("open")]
        public async Task<IActionResult> OpenPort([FromBody] PortRequest request)
        {
            if (request == null || string.IsNullOrEmpty(request.PortName))
            {
                return BadRequest(new { message = "PortName cannot be null or empty." });
            }

            string portName = request.PortName;
            Check = _serialPortManager.Check;
            loggerSerialControl.LogSystem("info", TAG + "API open called!");

            try
            {
                if (_serialPortManager.IsPortConfigured(portName))
                {
                    loggerSerialControl.LogSystem("info", TAG + $"Port {portName} is already configured.");
                    if (_serialPortManager.IsPortOpen(portName))
                    {
                        loggerSerialControl.LogSystem("info", TAG + $"Port {portName} is already open.");
                        return BadRequest(new { message = $"Port {portName} is already open." });
                    }
                    else
                    {
                        if (await _serialPortManager.Open(portName))
                        {
                            loggerSerialControl.LogSystem("info", TAG + $"Port {portName} successfully reopened.");
                            _dictionaryLogger.LogSerialDictionary(portName);
                            return Ok(new { message = $"Port {portName} opened." });
                        }
                        else
                        {
                            loggerSerialControl.LogSystem("error", TAG + $"Failed to reopen port {portName}.");
                            return StatusCode(500, new { message = $"Failed to reopen port {portName}." });
                        }
                    }
                }

                loggerSerialControl.LogSystem("info", TAG + $"Port {portName} is not configured. Configuring and opening.");
                if (await _serialPortManager.Open(portName))
                {
                    loggerSerialControl.LogSystem("info", TAG + "Open successfully!");
                    _dictionaryLogger.LogSerialDictionary(portName);
                    return Ok(new { message = $"Port {portName} opened." });
                }
                else
                {
                    loggerSerialControl.LogSystem("info", TAG + "Error while opening port!");
                    return StatusCode(500, new { message = "Error while opening port!" });
                }
            }
            catch (System.Exception ex)
            {
                loggerSerialControl.LogSystem("error", TAG + $"Error: {ex} || Error message: {ex.Message}");
                return StatusCode(500, new { message = $"Error: {ex} || Error message: {ex.Message}" });
            }
        }

        [HttpPost("close")]
        public IActionResult ClosePort([FromBody] PortRequest request)
        {
            if (request == null || string.IsNullOrEmpty(request.PortName))
            {
                return BadRequest(new { message = "PortName cannot be null or empty." });
            }

            string portName = request.PortName;
            loggerSerialControl.LogSystem("info", TAG + "API close called!");
            try
            {
                if (_serialPortManager.Close(portName))
                {
                    return Ok(new { message = $"Port {portName} closed" });
                }
                else
                {
                    loggerSerialControl.LogSystem("error", TAG + "Failed while closing port!");
                    return StatusCode(500, new { message = $"Failed while closing port!" });
                }
            }
            catch (Exception ex)
            {
                loggerSerialControl.LogSystem("error", TAG + $"Error: {ex} || Error message: {ex.Message}");
                return StatusCode(500, new { message = $"Error: {ex} || Error message: {ex.Message}" });
            }
        }

        [HttpPost("write")]
        public async Task<IActionResult> WriteToPort([FromBody] WriteRequest request)
        {
            if (request == null || string.IsNullOrEmpty(request.PortName) || string.IsNullOrEmpty(request.Message))
            {
                return BadRequest(new { message = "PortName and Message cannot be empty." });
            }

            string portName = request.PortName;
            string message = request.Message;
            loggerSerialControl.LogSystem("info", TAG + $"API write to {portName} is called!");

            try
            {
                await _serialPortManager.Write(portName, message);
                loggerSerialControl.LogSystem("info", TAG + $"API write to {portName} is done!");
                return Ok(new { message = $"Message sent to {portName}: {message}" });
            }
            catch (System.Exception ex)
            {
                loggerSerialControl.LogSystem("info", TAG + $"Error: {ex} || Error message: {ex.Message}");
                return StatusCode(500, new { message = $"Error: {ex} || Error message: {ex.Message}" });
            }
        }

        [HttpGet("GetAvailablePorts")]
        public IActionResult GetAvailablePorts()
        {
            loggerSerialControl.LogSystem("info", TAG + "API GetAvailablePorts called!");
            try
            {
                var ports = _serialPortManager.GetAvailablePorts();
                return Ok(new { message = ports });
            }
            catch (System.Exception ex)
            {
                loggerSerialControl.LogSystem("error", TAG + $"Error: {ex} || Error message: {ex.Message}");
                return StatusCode(500, new { message = $"Error : {ex} || Error message: {ex.Message}" });
            }
        }
    }
}
