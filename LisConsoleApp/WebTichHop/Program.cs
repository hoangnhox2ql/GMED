using System.IO;
using WebTichHop.Ultils;
using NLog;
using WebTichHop.Services;
using WebTichHop.Services.Transport;

var builder = WebApplication.CreateBuilder(args);

// Add services to the container.

builder.Services.AddControllers();
// Learn more about configuring Swagger/OpenAPI at https://aka.ms/aspnetcore/swashbuckle
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

/*Đăng ký class add thêm*/
//đăng ký controller SerialPortManager
builder.Services.AddSingleton<SerialPortManager>();  // For Serial Port operations
builder.Services.AddSingleton<TcpServerManager>();   // For TCP Server operations
builder.Services.AddSingleton<TcpIpManager>();       // Register TcpIpManager (missing service)
builder.Services.AddSingleton<DeviceList>();         // For managing device lists
builder.Services.AddSingleton<DictionaryLogger>();   // For logging dictionary changes
builder.Services.AddSingleton<AutoConnectManager>();
builder.Services.AddSingleton<DeviceDisconnectService>();

// Transport hub + adapters
builder.Services.AddSingleton<TransportHub>(sp =>
{
    var serial = sp.GetRequiredService<SerialPortManager>();
    var tcpClient = sp.GetRequiredService<TcpIpManager>();
    var tcpServer = sp.GetRequiredService<TcpServerManager>();
    return new TransportHub(new ITransportAdapter[]
    {
        new SerialAdapter(serial),
        new TcpClientAdapter(tcpClient),
        new TcpServerAdapter(tcpServer)
    });
});


/*Kết thúc đăng ký class add thêm*/


var app = builder.Build();

//Khai báo và tạo folder lưu dữ liệu log hệ thống
//file log system
//Logger1 logger = new Logger1();
//logger.Logfunc("logsystem", "logsystem.log", "infor", "LogSystem Start!");

Custom_Logger logger = new Custom_Logger();
logger.LogSystem(Content: "LogSystem Start!", Type: "trace");

// Middleware logic để thực thi AutoConnectManager
using (var scope = app.Services.CreateScope())
{
    var services = scope.ServiceProvider;
    try
    {
        // Ensure TransportHub is constructed early
        var transportHub = services.GetRequiredService<TransportHub>();

        var autoConnectManager = services.GetRequiredService<AutoConnectManager>();
        autoConnectManager.AutoConnectFromLogs();
        logger.LogSystem(Content: "Auto-connect process completed at startup.", Type: "info");
    }
    catch (Exception ex)
    {
        logger.LogSystem(Content: $"Error during auto-connect at startup: {ex.Message}", Type: "error");
    }
}

// Configure the HTTP request pipeline.
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

//app.UseHttpsRedirection();
app.UseAuthorization();
app.MapControllers();
string port = "";
string filepath = Path.Combine(Directory.GetCurrentDirectory(), "logger_config.txt");
foreach (string line in File.ReadLines(filepath))
{
    if (line.StartsWith("APIConfigPort="))
    {
        port = line.Substring(14);
        break;
    }
}
app.Run($"http://0.0.0.0:{port}");
