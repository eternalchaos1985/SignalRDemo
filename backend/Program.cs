using Backend.Hubs;
using Backend.Services;

var builder = WebApplication.CreateBuilder(args);

// Add services
builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

// Use Azure SignalR Service if connection string is configured, otherwise use local SignalR
var signalRConnectionString = builder.Configuration["Azure:SignalR:ConnectionString"];
Console.WriteLine($"Azure SignalR Connection String configured: {!string.IsNullOrEmpty(signalRConnectionString)}");

if (!string.IsNullOrEmpty(signalRConnectionString))
{
    Console.WriteLine("Using Azure SignalR Service");
    builder.Services.AddSignalR().AddAzureSignalR(signalRConnectionString);
}
else
{
    Console.WriteLine("Using local SignalR");
    builder.Services.AddSignalR();
}

builder.Services.AddSingleton<BatchProcessingService>();

// Configure CORS - allow frontend origins
builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowAngular", policy =>
    {
        policy.WithOrigins(
            "http://localhost:4200",
            "https://mango-pebble-033894a0f.4.azurestaticapps.net"
        )
        .AllowAnyMethod()
        .AllowAnyHeader()
        .AllowCredentials();
    });
});

var app = builder.Build();

// Enable Swagger in all environments for API documentation
app.UseSwagger();
app.UseSwaggerUI(c =>
{
    c.RoutePrefix = string.Empty; // Serve Swagger UI at root
});

app.UseCors("AllowAngular");
app.UseAuthorization();
app.MapControllers();
app.MapHub<NotificationHub>("/hubs/notifications");

app.Run();
