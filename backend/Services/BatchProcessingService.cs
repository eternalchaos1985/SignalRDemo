using Microsoft.AspNetCore.SignalR;
using Backend.Hubs;

namespace Backend.Services;

public class BatchProcessingService
{
    private readonly IHubContext<NotificationHub> _hubContext;
    private readonly ILogger<BatchProcessingService> _logger;

    public BatchProcessingService(IHubContext<NotificationHub> hubContext, ILogger<BatchProcessingService> logger)
    {
        _hubContext = hubContext;
        _logger = logger;
    }

    public async Task ProcessBatchAsync(string jobId, int totalItems)
    {
        _logger.LogInformation("Starting batch job {JobId} with {TotalItems} items", jobId, totalItems);

        for (int i = 1; i <= totalItems; i++)
        {
            // Simulate processing
            await Task.Delay(200);

            var progress = (int)((double)i / totalItems * 100);
            
            await _hubContext.Clients.All.SendAsync("BatchProgress", new
            {
                jobId,
                currentItem = i,
                totalItems,
                progress,
                status = $"Processing item {i} of {totalItems}"
            });
        }

        await _hubContext.Clients.All.SendAsync("BatchCompleted", new
        {
            jobId,
            totalItems,
            message = $"Batch job {jobId} completed successfully!"
        });

        _logger.LogInformation("Batch job {JobId} completed", jobId);
    }
}
