using CRMReact.Domain.Base.Interfaces;
using CRMReact.DTOs.DTOs;
using CRMReact.Server.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace CRMReact.Server.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class NotificationController : ControllerBase
    {
        private readonly IUnitOfWork _unitOfWork;

        public NotificationController(IUnitOfWork unitOfWork)
        {
            _unitOfWork = unitOfWork;
        }

        [HttpGet]
        public async Task<ActionResult> List(CancellationToken cancellationToken = default)
        {
            var userId = GetCurrentUserId();
            if (!userId.HasValue) return Ok(new { unreadCount = 0, items = Array.Empty<NotificationDTO>() });

            var items = await _unitOfWork.Notifications
                .FindByExpression(n => n.UserId == userId.Value)
                .AsNoTrackingSafe()
                .OrderByDescending(n => n.CreatedAt)
                .Take(30)
                .Select(n => new NotificationDTO
                {
                    Id = n.Id.ToString(),
                    UserId = n.UserId.ToString(),
                    Title = n.Title,
                    Message = n.Message,
                    Type = n.Type,
                    Link = n.Link,
                    IsRead = n.IsRead,
                    CreatedAt = n.CreatedAt
                })
                .ToListSafeAsync(cancellationToken);

            var unreadCount = await _unitOfWork.Notifications
                .FindByExpression(n => n.UserId == userId.Value && !n.IsRead)
                .AsNoTrackingSafe()
                .CountSafeAsync(cancellationToken);

            return Ok(new { unreadCount, items });
        }

        [HttpPatch("{id:guid}/read")]
        public async Task<ActionResult> MarkRead(Guid id, CancellationToken cancellationToken = default)
        {
            var userId = GetCurrentUserId();
            if (!userId.HasValue) return Unauthorized();

            var notif = await _unitOfWork.Notifications
                .FindByExpression(n => n.Id == id && n.UserId == userId.Value)
                .FirstOrDefaultSafeAsync(cancellationToken);
            if (notif == null) return NotFound();

            notif.IsRead = true;
            await _unitOfWork.Commit();
            return Ok(new { id = notif.Id.ToString(), isRead = true });
        }

        [HttpPatch("read-all")]
        public async Task<ActionResult> MarkAllRead(CancellationToken cancellationToken = default)
        {
            var userId = GetCurrentUserId();
            if (!userId.HasValue) return Unauthorized();

            var unread = await _unitOfWork.Notifications
                .FindByExpression(n => n.UserId == userId.Value && !n.IsRead)
                .ToListSafeAsync(cancellationToken);

            foreach (var n in unread)
            {
                n.IsRead = true;
            }
            if (unread.Count > 0)
            {
                await _unitOfWork.Commit();
            }

            return Ok(new { marked = unread.Count });
        }

        private Guid? GetCurrentUserId()
        {
            var str = User?.FindFirstValue(ClaimTypes.NameIdentifier);
            return Guid.TryParse(str, out var guid) ? guid : null;
        }
    }
}
