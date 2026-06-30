using Microsoft.AspNetCore.Mvc;
using System;
using WebTichHop.Ultils;

namespace WebTichHop.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class DeleteLogController : ControllerBase
    {
        private readonly DictionaryLogger _dictionaryLogger;

        public DeleteLogController(DictionaryLogger logger)
        {
            _dictionaryLogger = logger;
        }

        /// <summary>
        /// Xóa log của Serial Connection theo tên thiết bị.
        /// </summary>
        [HttpDelete("serial")]
        public IActionResult RemoveSerialConnection([FromBody] DeleteDevice Dev_del)
        {
            if (string.IsNullOrEmpty(Dev_del.DeviceName))
            {
                return BadRequest("Device Name must be specified.");
            }

            bool isRemoved = _dictionaryLogger.RemoveSinglePortLog(Dev_del.DeviceName);

            if (isRemoved)
            {
                return Ok($"Successfully removed serial connection for device: {Dev_del.DeviceName}");
            }

            return NotFound($"Device {Dev_del.DeviceName} not found in serial connection log.");
        }

        /// <summary>
        /// Xóa log của TCP Client theo tên thiết bị.
        /// </summary>
        [HttpDelete("tcp")]
        public IActionResult RemoveTcpClientConnection([FromBody] DeleteDevice Dev_del)
        {
            if (string.IsNullOrEmpty(Dev_del.DeviceName))
            {
                return BadRequest("Device Name must be specified.");
            }
            _dictionaryLogger.RemoveDeviceByDeviceName(Dev_del.DeviceName);
            bool isRemoved = _dictionaryLogger.RemoveTcpClientLogByDeviceName(Dev_del.DeviceName);
        

            if (isRemoved)
            {
                return Ok($"Successfully removed TCP client connection for device: {Dev_del.DeviceName}");
            }

            return NotFound($"Device {Dev_del.DeviceName} not found in TCP client log.");
        }
        public class DeleteDevice
        {
            public string DeviceName { get; set; }
        }
    }
}
