using AutoMapper;
using CRMReact.Domain.Activities.Entities;
using CRMReact.Domain.Base.Interfaces;
using CRMReact.DTOs.DTOs;
using CRMReact.Server.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Linq.Expressions;

namespace CRMReact.Server.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class ActivityController : AppController<Activity, ActivityDTO>
    {
        public ActivityController(IUnitOfWork unitOfWork, IMapper mapper) : base(unitOfWork, unitOfWork.Activities, mapper)
        {
        }

        protected override Expression<Func<Activity, ActivityDTO>> SelectExpression => x => new ActivityDTO
        {
            Id = x.Id.ToString(),
            Type = x.Type,
            Subject = x.Subject,
            Description = x.Description,
            DueDate = x.DueDate,
            CompletedAt = x.CompletedAt,
            IsCompleted = x.IsCompleted,
            AccountId = x.AccountId.HasValue ? x.AccountId.ToString() : null,
            AccountName = x.Account != null ? x.Account.Name : null,
            ContactId = x.ContactId.HasValue ? x.ContactId.ToString() : null,
            ContactName = x.Contact != null ? x.Contact.Name : null,
            TicketId = x.TicketId.HasValue ? x.TicketId.ToString() : null,
            TicketTitle = x.Ticket != null ? x.Ticket.Title : null,
            DealId = x.DealId.HasValue ? x.DealId.ToString() : null,
            DealTitle = x.Deal != null ? x.Deal.Title : null,
            OwnerId = x.OwnerId.HasValue ? x.OwnerId.ToString() : null,
            OwnerName = x.Owner != null ? x.Owner.Name : null,
            CreatedAt = x.CreatedAt,
            UpdatedAt = x.UpdatedAt,
            CreatedBy = x.CreatedBy
        };

        protected override Expression<Func<Activity, bool>> FindByExpression(string? filter)
        {
            return string.IsNullOrWhiteSpace(filter)
                ? x => true
                : x => x.Subject.Contains(filter)
                    || (x.Description != null && x.Description.Contains(filter))
                    || x.Type.Contains(filter);
        }

        protected override IQueryable<Activity> ApplyAdditionalFilters(IQueryable<Activity> query)
        {
            var type = Request?.Query["type"].ToString();
            if (!string.IsNullOrWhiteSpace(type) && !string.Equals(type, "all", StringComparison.OrdinalIgnoreCase))
            {
                query = query.Where(x => x.Type == type);
            }

            var accountId = Request?.Query["accountId"].ToString();
            if (Guid.TryParse(accountId, out var accGuid))
            {
                query = query.Where(x => x.AccountId == accGuid || (x.Contact != null && x.Contact.AccountId == accGuid));
            }

            var contactId = Request?.Query["contactId"].ToString();
            if (Guid.TryParse(contactId, out var conGuid))
            {
                query = query.Where(x => x.ContactId == conGuid);
            }

            var ticketId = Request?.Query["ticketId"].ToString();
            if (Guid.TryParse(ticketId, out var ticGuid))
            {
                query = query.Where(x => x.TicketId == ticGuid);
            }

            var dealId = Request?.Query["dealId"].ToString();
            if (Guid.TryParse(dealId, out var dealGuid))
            {
                query = query.Where(x => x.DealId == dealGuid);
            }

            var ownerId = Request?.Query["ownerId"].ToString();
            if (Guid.TryParse(ownerId, out var ownGuid))
            {
                query = query.Where(x => x.OwnerId == ownGuid);
            }

            var isCompleted = Request?.Query["isCompleted"].ToString();
            if (bool.TryParse(isCompleted, out var completedBool))
            {
                query = query.Where(x => x.IsCompleted == completedBool);
            }

            var overdue = Request?.Query["overdue"].ToString();
            if (string.Equals(overdue, "true", StringComparison.OrdinalIgnoreCase))
            {
                var today = DateTime.UtcNow.Date;
                query = query.Where(x => !x.IsCompleted && x.DueDate.HasValue && x.DueDate.Value.Date < today);
            }

            return query;
        }

        protected override IQueryable<Activity> ApplySorting(IQueryable<Activity> query, string? sortBy, string? sortDir)
        {
            bool desc = string.Equals(sortDir, "desc", StringComparison.OrdinalIgnoreCase);
            return (sortBy?.ToLowerInvariant()) switch
            {
                "subject" => desc ? query.OrderByDescending(x => x.Subject) : query.OrderBy(x => x.Subject),
                "type" => desc ? query.OrderByDescending(x => x.Type) : query.OrderBy(x => x.Type),
                "duedate" => desc ? query.OrderByDescending(x => x.DueDate) : query.OrderBy(x => x.DueDate),
                "iscompleted" => desc ? query.OrderByDescending(x => x.IsCompleted) : query.OrderBy(x => x.IsCompleted),
                _ => query.OrderByDescending(x => x.CreatedAt)
            };
        }

        [HttpPatch("{id:guid}/toggle-complete")]
        [Authorize]
        public async Task<ActionResult> ToggleComplete(Guid id, CancellationToken cancellationToken = default)
        {
            var activity = await Repository.FindByExpression(x => x.Id == id).FirstOrDefaultSafeAsync(cancellationToken);
            if (activity == null)
            {
                return NotFound();
            }

            activity.IsCompleted = !activity.IsCompleted;
            activity.CompletedAt = activity.IsCompleted ? DateTime.UtcNow : null;
            await UnitOfWork.Commit();

            var dto = await Repository.FindByExpression(x => x.Id == id).AsNoTrackingSafe().Select(SelectExpression).FirstOrDefaultSafeAsync(cancellationToken);
            return Ok(dto ?? Mapper.Map<ActivityDTO>(activity));
        }

        [HttpGet("export")]
        [Authorize]
        public async Task<IActionResult> ExportCsv(string? filter = null, string? sortBy = null, string? sortDir = null, CancellationToken cancellationToken = default)
        {
            var query = ApplySorting(ApplyAdditionalFilters(Repository.FindByExpression(FindByExpression(filter))).AsNoTrackingSafe(), sortBy, sortDir);
            var rows = await query.Select(SelectExpression).ToListSafeAsync(cancellationToken);
            var bytes = CsvExportHelper.ToCsvBytes(
                rows,
                ("Type", r => r.Type),
                ("Subject", r => r.Subject),
                ("Status", r => r.IsCompleted ? "Completed" : "Open"),
                ("DueDate", r => r.DueDate),
                ("Account", r => r.AccountName),
                ("Contact", r => r.ContactName),
                ("Deal", r => r.DealTitle),
                ("Ticket", r => r.TicketTitle),
                ("Owner", r => r.OwnerName),
                ("CreatedAt", r => r.CreatedAt)
            );
            return File(bytes, "text/csv", $"activities-{DateTime.UtcNow:yyyyMMdd}.csv");
        }
    }
}
