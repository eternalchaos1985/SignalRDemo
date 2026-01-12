using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;
using Backend.Hubs;
using Backend.Services;

namespace Backend.Controllers;

[ApiController]
[Route("api/[controller]")]
public class DemoController : ControllerBase
{
    private readonly IHubContext<NotificationHub> _hubContext;
    private readonly BatchProcessingService _batchService;
    private readonly ILogger<DemoController> _logger;

    public DemoController(
        IHubContext<NotificationHub> hubContext,
        BatchProcessingService batchService,
        ILogger<DemoController> logger)
    {
        _hubContext = hubContext;
        _batchService = batchService;
        _logger = logger;
    }

    [HttpPost("notify")]
    public async Task<IActionResult> SendNotification([FromBody] NotificationRequest request)
    {
        var notification = new
        {
            type = request.Type ?? "info",
            title = request.Title ?? "Notification",
            message = request.Message
        };

        if (request.Target == "me")
        {
            // Get the connection ID from the request header (set by the client)
            var connectionId = Request.Headers["X-SignalR-ConnectionId"].FirstOrDefault();
            if (!string.IsNullOrEmpty(connectionId))
            {
                await _hubContext.Clients.Client(connectionId).SendAsync("ReceiveNotification", notification);
            }
            else
            {
                // Fallback to all if no connection ID provided
                await _hubContext.Clients.All.SendAsync("ReceiveNotification", notification);
            }
        }
        else
        {
            await _hubContext.Clients.All.SendAsync("ReceiveNotification", notification);
        }

        return Ok(new { success = true, message = "Notification sent" });
    }

    [HttpPost("batch")]
    public IActionResult StartBatch([FromBody] BatchRequest request)
    {
        var jobId = Guid.NewGuid().ToString("N")[..8];
        var itemCount = request.ItemCount > 0 ? request.ItemCount : 10;

        // Fire and forget - process in background
        _ = _batchService.ProcessBatchAsync(jobId, itemCount);

        return Ok(new { success = true, jobId, itemCount });
    }

    [HttpPost("simulate-api")]
    public async Task<IActionResult> SimulateApiCall([FromBody] SimulateRequest request)
    {
        var delay = request.DelayMs > 0 ? request.DelayMs : 1000;
        
        await Task.Delay(delay);

        if (request.ShouldFail)
        {
            return StatusCode(500, new { success = false, error = "Simulated API failure" });
        }

        return Ok(new { 
            success = true, 
            message = "API call completed",
            data = new { timestamp = DateTime.UtcNow, delayMs = delay }
        });
    }
}

public record NotificationRequest(string? Type, string? Title, string Message, string? Target);
public record BatchRequest(int ItemCount);
public record SimulateRequest(int DelayMs, bool ShouldFail);
