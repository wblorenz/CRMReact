using CRMReact.Domain.Base.Interfaces;
using CRMReact.Domain.Notifications.Entities;
using CRMReact.DTOs.DTOs;
using CRMReact.Server.Hubs;
using Microsoft.AspNetCore.SignalR;
using System.Text.RegularExpressions;

namespace CRMReact.Server.Services
{
    public interface INotificationService
    {
        Task NotifyUserAsync(Guid userId, string title, string message, string type = "Info", string? link = null, CancellationToken cancellationToken = default);
        Task NotifyMentionsAsync(string text, string contextTitle, string? link, Guid? excludeUserId = null, CancellationToken cancellationToken = default);
    }

    public partial class NotificationService : INotificationService
    {
        private readonly IUnitOfWork _unitOfWork;
        private readonly IHubContext<NotificationHub>? _hubContext;

        [GeneratedRegex(@"(?<!\w)@([a-zA-Z0-9_.-]{2,50})", RegexOptions.Compiled)]
        private static partial Regex MentionRegex();

        public NotificationService(IUnitOfWork unitOfWork, IHubContext<NotificationHub>? hubContext = null)
        {
            _unitOfWork = unitOfWork;
            _hubContext = hubContext;
        }

        public async Task NotifyUserAsync(
            Guid userId,
            string title,
            string message,
            string type = "Info",
            string? link = null,
            CancellationToken cancellationToken = default)
        {
            var notification = new Notification
            {
                Id = Guid.NewGuid(),
                UserId = userId,
                Title = title.Length > 200 ? title[..200] : title,
                Message = message.Length > 1000 ? message[..1000] : message,
                Type = type,
                Link = link,
                IsRead = false
            };

            _unitOfWork.Notifications.Add(notification);
            await _unitOfWork.Commit();

            if (_hubContext != null)
            {
                var dto = new NotificationDTO
                {
                    Id = notification.Id.ToString(),
                    UserId = notification.UserId.ToString(),
                    Title = notification.Title,
                    Message = notification.Message,
                    Type = notification.Type,
                    Link = notification.Link,
                    IsRead = notification.IsRead,
                    CreatedAt = notification.CreatedAt
                };

                await _hubContext.Clients.User(userId.ToString())
                    .SendAsync("ReceiveNotification", dto, cancellationToken);
            }
        }

        public async Task NotifyMentionsAsync(
            string text,
            string contextTitle,
            string? link,
            Guid? excludeUserId = null,
            CancellationToken cancellationToken = default)
        {
            if (string.IsNullOrWhiteSpace(text)) return;

            var usernames = MentionRegex().Matches(text)
                .Select(m => m.Groups[1].Value.ToLowerInvariant())
                .Distinct()
                .ToList();

            if (usernames.Count == 0) return;

            var activeUsers = await _unitOfWork.Users
                .FindByExpression(u => u.IsActive)
                .AsNoTrackingSafe()
                .Select(u => new { u.Id, u.Name })
                .ToListSafeAsync(cancellationToken);

            var matchedUsers = activeUsers
                .Where(u => usernames.Contains(u.Name.ToLowerInvariant()) && (!excludeUserId.HasValue || u.Id != excludeUserId.Value))
                .ToList();

            foreach (var user in matchedUsers)
            {
                var snippet = text.Length > 140 ? text[..140] + "…" : text;
                await NotifyUserAsync(
                    user.Id,
                    $"Mentioned in {contextTitle}",
                    snippet,
                    "Mention",
                    link,
                    cancellationToken);
            }
        }
    }
}
