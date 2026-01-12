using Microsoft.AspNetCore.SignalR;
using System.Collections.Concurrent;

namespace Backend.Hubs;

public class NotificationHub : Hub
{
    private readonly ILogger<NotificationHub> _logger;
    private static readonly ConcurrentDictionary<string, GameRoom> _gameRooms = new();
    private static readonly ConcurrentDictionary<string, string> _playerRooms = new();
    private static readonly ConcurrentDictionary<string, string> _drawingRoomUsers = new();
    private const string DefaultRoom = "checkers-room";
    private const string SpeechRoom = "speech-room";
    private const string DrawingRoom = "drawing-room";

    public NotificationHub(ILogger<NotificationHub> logger)
    {
        _logger = logger;
    }

    public override async Task OnConnectedAsync()
    {
        _logger.LogInformation("Client connected: {ConnectionId}", Context.ConnectionId);
        await Clients.Caller.SendAsync("ReceiveNotification", new
        {
            type = "success",
            title = "Connected",
            message = "Successfully connected to SignalR hub"
        });
        await base.OnConnectedAsync();
    }

    public override async Task OnDisconnectedAsync(Exception? exception)
    {
        _logger.LogInformation("Client disconnected: {ConnectionId}", Context.ConnectionId);
        
        // Handle game disconnect
        if (_playerRooms.TryRemove(Context.ConnectionId, out var roomId))
        {
            if (_gameRooms.TryGetValue(roomId, out var room))
            {
                room.Players.Remove(Context.ConnectionId);
                if (room.Players.Count == 0)
                {
                    _gameRooms.TryRemove(roomId, out _);
                }
                else
                {
                    room.GameStarted = false;
                    await Clients.Group(roomId).SendAsync("GameState", room.ToGameState());
                }
            }
        }

        // Handle drawing room disconnect
        if (_drawingRoomUsers.TryRemove(Context.ConnectionId, out _))
        {
            var userCount = _drawingRoomUsers.Count;
            await Clients.Group(DrawingRoom).SendAsync("DrawingUsersCount", userCount);
        }
        
        await base.OnDisconnectedAsync(exception);
    }

    public async Task SendMessage(string user, string message)
    {
        _logger.LogInformation("Message from {User}: {Message}", user, message);
        await Clients.All.SendAsync("ReceiveMessage", new
        {
            user,
            message,
            timestamp = DateTime.UtcNow
        });
    }

    public async Task JoinGroup(string groupName)
    {
        await Groups.AddToGroupAsync(Context.ConnectionId, groupName);
        await Clients.Group(groupName).SendAsync("ReceiveNotification", new
        {
            type = "info",
            title = "Group",
            message = $"User joined group: {groupName}"
        });
    }

    public async Task LeaveGroup(string groupName)
    {
        await Groups.RemoveFromGroupAsync(Context.ConnectionId, groupName);
    }

    // Checkers Game Methods
    public async Task JoinGame()
    {
        var room = _gameRooms.GetOrAdd(DefaultRoom, _ => new GameRoom());
        
        if (room.Players.Count >= 2)
        {
            await Clients.Caller.SendAsync("ReceiveNotification", new
            {
                type = "error",
                title = "Game Full",
                message = "This game room is full. Please wait."
            });
            return;
        }

        if (!room.Players.Contains(Context.ConnectionId))
        {
            room.Players.Add(Context.ConnectionId);
            _playerRooms[Context.ConnectionId] = DefaultRoom;
        }

        await Groups.AddToGroupAsync(Context.ConnectionId, DefaultRoom);

        var playerNumber = room.Players.IndexOf(Context.ConnectionId) + 1;
        await Clients.Caller.SendAsync("PlayerAssigned", playerNumber);

        if (room.Players.Count == 2)
        {
            room.GameStarted = true;
            room.InitializeBoard();
        }

        await Clients.Group(DefaultRoom).SendAsync("GameState", room.ToGameState());
        
        _logger.LogInformation("Player {Player} joined game. Total players: {Count}", 
            Context.ConnectionId, room.Players.Count);
    }

    public async Task LeaveGame()
    {
        if (_playerRooms.TryRemove(Context.ConnectionId, out var roomId))
        {
            await Groups.RemoveFromGroupAsync(Context.ConnectionId, roomId);
            
            if (_gameRooms.TryGetValue(roomId, out var room))
            {
                room.Players.Remove(Context.ConnectionId);
                if (room.Players.Count == 0)
                {
                    _gameRooms.TryRemove(roomId, out _);
                }
                else
                {
                    room.GameStarted = false;
                    await Clients.Group(roomId).SendAsync("GameState", room.ToGameState());
                }
            }
        }
    }

    public async Task MakeMove(GameMove move)
    {
        if (!_playerRooms.TryGetValue(Context.ConnectionId, out var roomId))
            return;
            
        if (!_gameRooms.TryGetValue(roomId, out var room))
            return;

        var playerIndex = room.Players.IndexOf(Context.ConnectionId);
        var playerNumber = playerIndex + 1;

        if (playerNumber != room.CurrentTurn)
        {
            await Clients.Caller.SendAsync("ReceiveNotification", new
            {
                type = "error",
                title = "Invalid Move",
                message = "It's not your turn!"
            });
            return;
        }

        // Execute the move
        var piece = room.Board[move.From.Row][move.From.Col];
        room.Board[move.To.Row][move.To.Col] = piece;
        room.Board[move.From.Row][move.From.Col] = null;

        // Handle capture
        if (move.Captured != null)
        {
            room.Board[move.Captured.Row][move.Captured.Col] = null;
            if (playerNumber == 1)
                room.Score1++;
            else
                room.Score2++;
        }

        // Check for king promotion
        if (piece != null)
        {
            if ((playerNumber == 1 && move.To.Row == 0) || 
                (playerNumber == 2 && move.To.Row == 7))
            {
                piece.IsKing = true;
            }
        }

        // Check for winner
        var player1Pieces = CountPieces(room.Board, 1);
        var player2Pieces = CountPieces(room.Board, 2);

        if (player1Pieces == 0)
            room.Winner = 2;
        else if (player2Pieces == 0)
            room.Winner = 1;

        // Switch turns
        room.CurrentTurn = room.CurrentTurn == 1 ? 2 : 1;

        await Clients.Group(roomId).SendAsync("MoveMade", move);
        await Clients.Group(roomId).SendAsync("GameState", room.ToGameState());
    }

    public async Task RequestNewGame()
    {
        if (!_playerRooms.TryGetValue(Context.ConnectionId, out var roomId))
            return;
            
        if (!_gameRooms.TryGetValue(roomId, out var room))
            return;

        room.InitializeBoard();
        room.CurrentTurn = 1;
        room.Score1 = 0;
        room.Score2 = 0;
        room.Winner = null;
        room.GameStarted = room.Players.Count == 2;

        await Clients.Group(roomId).SendAsync("GameState", room.ToGameState());
    }

    // Speech Translation Methods
    public async Task JoinSpeechRoom()
    {
        await Groups.AddToGroupAsync(Context.ConnectionId, SpeechRoom);
        _logger.LogInformation("User {ConnectionId} joined speech room", Context.ConnectionId);
        
        await Clients.Caller.SendAsync("ReceiveNotification", new
        {
            type = "info",
            title = "Speech Room",
            message = "Joined the speech translation room"
        });
    }

    public async Task LeaveSpeechRoom()
    {
        await Groups.RemoveFromGroupAsync(Context.ConnectionId, SpeechRoom);
        _logger.LogInformation("User {ConnectionId} left speech room", Context.ConnectionId);
    }

    public async Task SendSpeechMessage(string user, string text, string sourceLanguage)
    {
        _logger.LogInformation("Speech from {User} ({Lang}): {Text}", user, sourceLanguage, text);
        
        await Clients.Group(SpeechRoom).SendAsync("ReceiveSpeechMessage", new
        {
            user,
            text,
            sourceLanguage,
            timestamp = DateTime.UtcNow
        });
    }

    // Drawing Methods
    public async Task JoinDrawingRoom()
    {
        await Groups.AddToGroupAsync(Context.ConnectionId, DrawingRoom);
        _drawingRoomUsers[Context.ConnectionId] = DrawingRoom;
        
        var userCount = _drawingRoomUsers.Count;
        await Clients.Group(DrawingRoom).SendAsync("DrawingUsersCount", userCount);
        
        _logger.LogInformation("User {ConnectionId} joined drawing room. Total users: {Count}", 
            Context.ConnectionId, userCount);
    }

    public async Task LeaveDrawingRoom()
    {
        await Groups.RemoveFromGroupAsync(Context.ConnectionId, DrawingRoom);
        _drawingRoomUsers.TryRemove(Context.ConnectionId, out _);
        
        var userCount = _drawingRoomUsers.Count;
        await Clients.Group(DrawingRoom).SendAsync("DrawingUsersCount", userCount);
        
        _logger.LogInformation("User {ConnectionId} left drawing room", Context.ConnectionId);
    }

    public async Task SendDrawingPoint(object point)
    {
        // Broadcast to all OTHER users in the drawing room
        await Clients.OthersInGroup(DrawingRoom).SendAsync("ReceiveDrawingPoint", point);
    }

    public async Task ClearCanvas()
    {
        _logger.LogInformation("Canvas cleared by {ConnectionId}", Context.ConnectionId);
        await Clients.Group(DrawingRoom).SendAsync("CanvasCleared");
    }

    private static int CountPieces(GamePiece?[][] board, int player)
    {
        int count = 0;
        for (int r = 0; r < 8; r++)
            for (int c = 0; c < 8; c++)
                if (board[r][c]?.Player == player)
                    count++;
        return count;
    }
}

public class GameRoom
{
    public List<string> Players { get; } = new();
    public GamePiece?[][] Board { get; set; } = new GamePiece?[8][];
    public int CurrentTurn { get; set; } = 1;
    public int Score1 { get; set; } = 0;
    public int Score2 { get; set; } = 0;
    public bool GameStarted { get; set; } = false;
    public int? Winner { get; set; } = null;

    public GameRoom()
    {
        InitializeBoard();
    }

    public void InitializeBoard()
    {
        Board = new GamePiece?[8][];
        for (int row = 0; row < 8; row++)
        {
            Board[row] = new GamePiece?[8];
            for (int col = 0; col < 8; col++)
            {
                if ((row + col) % 2 == 1)
                {
                    if (row < 3)
                        Board[row][col] = new GamePiece { Player = 2, IsKing = false };
                    else if (row > 4)
                        Board[row][col] = new GamePiece { Player = 1, IsKing = false };
                }
            }
        }
        Winner = null;
    }

    public object ToGameState()
    {
        return new
        {
            board = Board,
            currentTurn = CurrentTurn,
            scores = new { player1 = Score1, player2 = Score2 },
            players = Players,
            gameStarted = GameStarted,
            winner = Winner
        };
    }
}

public class GamePiece
{
    public int Player { get; set; }
    public bool IsKing { get; set; }
}

public class GameMove
{
    public Position From { get; set; } = new();
    public Position To { get; set; } = new();
    public Position? Captured { get; set; }
}

public class Position
{
    public int Row { get; set; }
    public int Col { get; set; }
}
