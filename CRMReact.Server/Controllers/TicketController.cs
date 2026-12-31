using AutoMapper;
using CRMReact.Domain.Base.Interfaces;
using CRMReact.Domain.Tickets.Entities;
using CRMReact.DTOs;
using CRMReact.DTOs.DTOs;
using CRMReact.Server.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Linq.Expressions;
using System.Security.Claims;

namespace CRMReact.Server.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class TicketController : AppController<Ticket, TicketDTO>
    {
        private readonly INotificationService? _notificationService;
        private readonly IAutomationEngine? _automationEngine;

        public TicketController(
            IUnitOfWork unitOfWork,
            IMapper mapper,
            INotificationService? notificationService = null,
            IAutomationEngine? automationEngine = null)
            : base(unitOfWork, unitOfWork.Tickets, mapper)
        {
            _notificationService = notificationService;
            _automationEngine = automationEngine;
        }

        protected override Expression<Func<Ticket, TicketDTO>> SelectExpression => x => new TicketDTO()
        {
            Id = x.Id.ToString(),
            Title = x.Title,
            Description = x.Description,
            Solution = x.Solution,
            Date = x.Date,
            Contact = x.Contact != null ? x.Contact.Name : null,
            ContactId = x.ContactId.HasValue ? x.ContactId.ToString() : null,
            AccountId = x.Contact != null && x.Contact.AccountId.HasValue ? x.Contact.AccountId.ToString() : null,
            Account = x.Contact != null && x.Contact.Account != null ? x.Contact.Account.Name : null,
            Status = x.Status,
            Priority = x.Priority,
            Category = x.Category,
            Tags = x.Tags,
            DueDate = x.DueDate,
            AssignedToUserId = x.AssignedToUserId.HasValue ? x.AssignedToUserId.ToString() : null,
            AssignedToUserName = x.AssignedToUser != null ? x.AssignedToUser.Name : null,
            CommentCount = x.Comments.Count,
            CreatedAt = x.CreatedAt,
            UpdatedAt = x.UpdatedAt,
            CreatedBy = x.CreatedBy
        };

        protected override Expression<Func<Ticket, bool>> FindByExpression(string? filter)
        {
            return string.IsNullOrWhiteSpace(filter)
                ? x => true
                : x => x.Title.Contains(filter)
                    || x.Description.Contains(filter)
                    || (x.Solution != null && x.Solution.Contains(filter))
                    || (x.Category != null && x.Category.Contains(filter))
                    || (x.Tags != null && x.Tags.Contains(filter));
        }

        protected override IQueryable<Ticket> ApplyAdditionalFilters(IQueryable<Ticket> query)
        {
            var status = Request?.Query["status"].ToString();
            if (!string.IsNullOrWhiteSpace(status) && !string.Equals(status, "all", StringComparison.OrdinalIgnoreCase))
            {
                if (string.Equals(status, "active", StringComparison.OrdinalIgnoreCase))
                {
                    query = query.Where(x => x.Status != "Resolved" && x.Status != "Closed");
                }
                else if (string.Equals(status, "completed", StringComparison.OrdinalIgnoreCase))
                {
                    query = query.Where(x => x.Status == "Resolved" || x.Status == "Closed");
                }
                else
                {
                    query = query.Where(x => x.Status == status);
                }
            }

            var priority = Request?.Query["priority"].ToString();
            if (!string.IsNullOrWhiteSpace(priority) && !string.Equals(priority, "all", StringComparison.OrdinalIgnoreCase))
            {
                query = query.Where(x => x.Priority == priority);
            }

            var contactId = Request?.Query["contactId"].ToString();
            if (Guid.TryParse(contactId, out var contactGuid))
            {
                query = query.Where(x => x.ContactId == contactGuid);
            }

            var accountId = Request?.Query["accountId"].ToString();
            if (Guid.TryParse(accountId, out var accountGuid))
            {
                query = query.Where(x => x.Contact != null && x.Contact.AccountId == accountGuid);
            }

            var assignedToUserId = Request?.Query["assignedToUserId"].ToString();
            if (Guid.TryParse(assignedToUserId, out var assigneeGuid))
            {
                query = query.Where(x => x.AssignedToUserId == assigneeGuid);
            }

            var overdue = Request?.Query["overdue"].ToString();
            if (string.Equals(overdue, "true", StringComparison.OrdinalIgnoreCase))
            {
                var now = DateTime.UtcNow.Date;
                query = query.Where(x => x.DueDate.HasValue && x.DueDate.Value.Date < now && x.Status != "Resolved" && x.Status != "Closed");
            }

            return query;
        }

        protected override IQueryable<Ticket> ApplySorting(IQueryable<Ticket> query, string? sortBy, string? sortDir)
        {
            bool desc = string.Equals(sortDir, "desc", StringComparison.OrdinalIgnoreCase);
            return (sortBy?.ToLowerInvariant()) switch
            {
                "title" => desc ? query.OrderByDescending(x => x.Title) : query.OrderBy(x => x.Title),
                "status" => desc ? query.OrderByDescending(x => x.Status) : query.OrderBy(x => x.Status),
                "priority" => desc ? query.OrderByDescending(x => x.Priority) : query.OrderBy(x => x.Priority),
                "date" => desc ? query.OrderByDescending(x => x.Date) : query.OrderBy(x => x.Date),
                "duedate" => desc ? query.OrderByDescending(x => x.DueDate) : query.OrderBy(x => x.DueDate),
                "createdat" => desc ? query.OrderByDescending(x => x.CreatedAt) : query.OrderBy(x => x.CreatedAt),
                _ => query.OrderByDescending(x => x.Date).ThenByDescending(x => x.CreatedAt)
            };
        }

        public override async Task<ActionResult> Insert([FromBody] TicketDTO dto, CancellationToken cancellationToken = default)
        {
            var ticket = Mapper.Map<Ticket>(dto, x =>
            {
                x.Items[DTOConfiguration.ContextKey] = this.UnitOfWork;
            });
            Repository.Add(ticket);
            await UnitOfWork.Commit();

            if (_automationEngine != null)
            {
                await _automationEngine.OnTicketCreatedAsync(ticket, cancellationToken);
            }

            if (_notificationService != null && ticket.AssignedToUserId.HasValue)
            {
                var currentUid = User?.FindFirstValue(ClaimTypes.NameIdentifier);
                if (!Guid.TryParse(currentUid, out var actorId) || actorId != ticket.AssignedToUserId.Value)
                {
                    await _notificationService.NotifyUserAsync(
                        ticket.AssignedToUserId.Value,
                        $"Ticket Assigned: {ticket.Title}",
                        $"Priority: {ticket.Priority}. Assigned by {User?.Identity?.Name ?? "CRM"}.",
                        "Ticket",
                        $"/tickets/{ticket.Id}",
                        cancellationToken);
                }
            }

            var createdDto = await Repository.FindByExpression(x => x.Id == ticket.Id).AsNoTrackingSafe().Select(SelectExpression).FirstOrDefaultSafeAsync(cancellationToken);
            return Ok(createdDto ?? Mapper.Map<TicketDTO>(ticket));
        }

        public override async Task<ActionResult> Edit([FromBody] TicketDTO dto, CancellationToken cancellationToken = default)
        {
            Guid? previousAssignee = null;
            if (Guid.TryParse(dto.Id ?? "", out var parsedId))
            {
                previousAssignee = await Repository.FindByExpression(t => t.Id == parsedId)
                    .AsNoTrackingSafe()
                    .Select(t => t.AssignedToUserId)
                    .FirstOrDefaultSafeAsync(cancellationToken);
            }

            var result = await base.Edit(dto, cancellationToken);

            if (result is OkObjectResult && _notificationService != null
                && Guid.TryParse(dto.AssignedToUserId ?? "", out var newAssignee)
                && newAssignee != previousAssignee
                && Guid.TryParse(dto.Id ?? "", out var ticketGuid))
            {
                var currentUid = User?.FindFirstValue(ClaimTypes.NameIdentifier);
                if (!Guid.TryParse(currentUid, out var actorId) || actorId != newAssignee)
                {
                    await _notificationService.NotifyUserAsync(
                        newAssignee,
                        $"Ticket Assigned: {dto.Title}",
                        $"Assigned to you by {User?.Identity?.Name ?? "CRM"} ({dto.Priority} priority).",
                        "Ticket",
                        $"/tickets/{ticketGuid}",
                        cancellationToken);
                }
            }

            return result;
        }

        [HttpGet("{ticketId:guid}/comments")]
        [Authorize]
        public async Task<ActionResult> GetComments(Guid ticketId, CancellationToken cancellationToken = default)
        {
            var comments = await UnitOfWork.TicketComments
                .FindByExpression(c => c.TicketId == ticketId)
                .AsNoTrackingSafe()
                .OrderBy(c => c.CreatedAt)
                .Select(c => new TicketCommentDTO
                {
                    Id = c.Id.ToString(),
                    TicketId = c.TicketId.ToString(),
                    AuthorUserId = c.AuthorUserId.HasValue ? c.AuthorUserId.ToString() : null,
                    AuthorName = !string.IsNullOrEmpty(c.AuthorName) ? c.AuthorName : (c.AuthorUser != null ? c.AuthorUser.Name : c.CreatedBy),
                    Content = c.Content,
                    IsInternal = c.IsInternal,
                    CreatedAt = c.CreatedAt,
                    UpdatedAt = c.UpdatedAt,
                    CreatedBy = c.CreatedBy
                })
                .ToListSafeAsync(cancellationToken);

            return Ok(comments);
        }

        public class CreateCommentRequest
        {
            public string Content { get; set; } = string.Empty;
            public bool IsInternal { get; set; }
        }

        [HttpPost("{ticketId:guid}/comments")]
        [Authorize]
        public async Task<ActionResult> AddComment(Guid ticketId, [FromBody] CreateCommentRequest request, CancellationToken cancellationToken = default)
        {
            var ticketTitle = await UnitOfWork.Tickets
                .FindByExpression(t => t.Id == ticketId)
                .AsNoTrackingSafe()
                .Select(t => t.Title)
                .FirstOrDefaultSafeAsync(cancellationToken);

            if (ticketTitle == null)
            {
                return NotFound("Ticket not found.");
            }

            if (string.IsNullOrWhiteSpace(request.Content))
            {
                return BadRequest("Comment content is required.");
            }

            var userIdStr = User?.FindFirstValue(ClaimTypes.NameIdentifier);
            Guid? authorUserId = Guid.TryParse(userIdStr, out var parsedId) ? parsedId : null;
            var authorName = User?.Identity?.Name ?? "System";

            var comment = new TicketComment
            {
                Id = Guid.NewGuid(),
                TicketId = ticketId,
                AuthorUserId = authorUserId,
                AuthorName = authorName,
                Content = request.Content.Trim(),
                IsInternal = request.IsInternal
            };

            UnitOfWork.TicketComments.Add(comment);
            await UnitOfWork.Commit();

            if (_notificationService != null)
            {
                await _notificationService.NotifyMentionsAsync(
                    comment.Content,
                    $"Ticket: {ticketTitle}",
                    $"/tickets/{ticketId}",
                    authorUserId,
                    cancellationToken);
            }

            return Ok(new TicketCommentDTO
            {
                Id = comment.Id.ToString(),
                TicketId = comment.TicketId.ToString(),
                AuthorUserId = comment.AuthorUserId?.ToString(),
                AuthorName = comment.AuthorName,
                Content = comment.Content,
                IsInternal = comment.IsInternal,
                CreatedAt = comment.CreatedAt,
                UpdatedAt = comment.UpdatedAt,
                CreatedBy = comment.CreatedBy
            });
        }

        [HttpDelete("{ticketId:guid}/comments/{commentId:guid}")]
        [Authorize]
        public async Task<ActionResult> DeleteComment(Guid ticketId, Guid commentId, CancellationToken cancellationToken = default)
        {
            var comment = await UnitOfWork.TicketComments
                .FindByExpression(c => c.Id == commentId && c.TicketId == ticketId)
                .FirstOrDefaultSafeAsync(cancellationToken);

            if (comment == null)
            {
                return NotFound();
            }

            UnitOfWork.TicketComments.Delete(comment);
            await UnitOfWork.Commit();
            return Ok(new { id = commentId });
        }

        [HttpGet("export")]
        [Authorize]
        public async Task<IActionResult> ExportCsv(string? filter = null, string? sortBy = null, string? sortDir = null, CancellationToken cancellationToken = default)
        {
            var query = ApplySorting(ApplyAdditionalFilters(Repository.FindByExpression(FindByExpression(filter))).AsNoTrackingSafe(), sortBy, sortDir);
            var rows = await query.Select(SelectExpression).ToListSafeAsync(cancellationToken);
            var bytes = CsvExportHelper.ToCsvBytes(
                rows,
                ("Title", r => r.Title),
                ("Status", r => r.Status),
                ("Priority", r => r.Priority),
                ("Category", r => r.Category),
                ("Contact", r => r.Contact),
                ("Account", r => r.Account),
                ("AssignedTo", r => r.AssignedToUserName),
                ("Date", r => r.Date),
                ("DueDate", r => r.DueDate),
                ("Solution", r => r.Solution)
            );
            return File(bytes, "text/csv", $"tickets-{DateTime.UtcNow:yyyyMMdd}.csv");
        }
    }
}
