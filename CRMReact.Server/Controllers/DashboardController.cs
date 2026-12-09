using CRMReact.Domain.Base.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Globalization;
using System.Security.Claims;

namespace CRMReact.Server.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class DashboardController : ControllerBase
    {
        public IUnitOfWork _unitOfWork { get; set; }

        public DashboardController(IUnitOfWork unitOfWork)
        {
            _unitOfWork = unitOfWork;
        }

        [HttpGet]
        public ActionResult ReturnDashboard()
        {
            var now = DateTime.UtcNow;
            var today = now.Date;

            var accountsCount = _unitOfWork.Accounts.FindByExpression(x => true).Count();
            var contactsCount = _unitOfWork.Contacts.FindByExpression(x => true).Count();

            var tickets = _unitOfWork.Tickets.FindByExpression(x => true)
                .Select(x => new
                {
                    x.Id,
                    x.Title,
                    x.Status,
                    x.Priority,
                    x.Date,
                    x.DueDate,
                    x.Solution,
                    x.AssignedToUserId,
                    AssignedToUserName = x.AssignedToUser != null ? x.AssignedToUser.Name : null,
                    ContactName = x.Contact != null ? x.Contact.Name : null,
                    x.CreatedAt
                })
                .ToList();

            bool IsResolved(string status, string? solution) =>
                status == "Resolved" || status == "Closed" || (status == "Open" && !string.IsNullOrEmpty(solution));

            var ticketsOpen = tickets.Count(t => !IsResolved(t.Status, t.Solution));
            var ticketsClosed = tickets.Count(t => IsResolved(t.Status, t.Solution));

            var deals = _unitOfWork.Deals.FindByExpression(x => true)
                .Select(d => new
                {
                    d.Id,
                    d.Title,
                    d.Stage,
                    d.Value,
                    d.Probability
                })
                .ToList();

            var activeDeals = deals.Where(d => d.Stage != "Won" && d.Stage != "Lost").ToList();
            var wonDeals = deals.Where(d => d.Stage == "Won").ToList();

            var activities = _unitOfWork.Activities.FindByExpression(x => true)
                .Select(a => new
                {
                    a.Id,
                    a.Type,
                    a.Subject,
                    a.DueDate,
                    a.IsCompleted,
                    a.CreatedAt,
                    a.CreatedBy,
                    AccountName = a.Account != null ? a.Account.Name : null,
                    ContactName = a.Contact != null ? a.Contact.Name : null,
                    DealTitle = a.Deal != null ? a.Deal.Title : null,
                    TicketTitle = a.Ticket != null ? a.Ticket.Title : null
                })
                .ToList();

            var openTasks = activities.Where(a => !a.IsCompleted && (a.Type == "Task" || a.DueDate.HasValue)).ToList();
            var overdueTasksCount = openTasks.Count(a => a.DueDate.HasValue && a.DueDate.Value.Date < today);

            var statusOrder = new[] { "Open", "InProgress", "Waiting", "Resolved", "Closed" };
            var ticketsByStatus = statusOrder.Select(s => new
            {
                label = s,
                count = tickets.Count(t => t.Status == s)
            }).ToList();

            var priorityOrder = new[] { "Urgent", "High", "Medium", "Low" };
            var ticketsByPriority = priorityOrder.Select(p => new
            {
                label = p,
                count = tickets.Count(t => t.Priority == p)
            }).ToList();

            var stageOrder = new[] { "Lead", "Qualified", "Proposal", "Negotiation", "Won", "Lost" };
            var dealsByStage = stageOrder.Select(stage => new
            {
                stage,
                count = deals.Count(d => d.Stage == stage),
                totalValue = deals.Where(d => d.Stage == stage).Sum(d => d.Value)
            }).ToList();

            var ticketsTrend = Enumerable.Range(0, 6)
                .Select(i => today.AddMonths(-(5 - i)))
                .Select(monthDate =>
                {
                    var mTickets = tickets.Where(t =>
                    {
                        var dt = t.Date ?? t.CreatedAt;
                        return dt.Year == monthDate.Year && dt.Month == monthDate.Month;
                    }).ToList();

                    return new
                    {
                        month = monthDate.ToString("MMM", CultureInfo.InvariantCulture),
                        opened = mTickets.Count,
                        resolved = mTickets.Count(t => IsResolved(t.Status, t.Solution))
                    };
                })
                .ToList();

            var currentUserIdStr = User?.FindFirstValue(ClaimTypes.NameIdentifier);
            Guid? currentUserId = Guid.TryParse(currentUserIdStr, out var uid) ? uid : null;

            var myOpenTicketsQuery = tickets
                .Where(t => !IsResolved(t.Status, t.Solution))
                .OrderByDescending(t => currentUserId.HasValue && t.AssignedToUserId == currentUserId.Value)
                .ThenBy(t => t.DueDate ?? DateTime.MaxValue)
                .ThenByDescending(t => t.CreatedAt)
                .Take(5)
                .Select(t => new
                {
                    id = t.Id.ToString(),
                    title = t.Title,
                    status = t.Status,
                    priority = t.Priority,
                    dueDate = t.DueDate,
                    contact = t.ContactName,
                    assignedToUserName = t.AssignedToUserName,
                    isAssignedToMe = currentUserId.HasValue && t.AssignedToUserId == currentUserId.Value
                })
                .ToList();

            var upcomingTasks = openTasks
                .OrderBy(a => a.DueDate ?? DateTime.MaxValue)
                .Take(6)
                .Select(a => new
                {
                    id = a.Id.ToString(),
                    type = a.Type,
                    subject = a.Subject,
                    dueDate = a.DueDate,
                    isOverdue = a.DueDate.HasValue && a.DueDate.Value.Date < today,
                    relatedName = a.DealTitle ?? a.TicketTitle ?? a.AccountName ?? a.ContactName
                })
                .ToList();

            var recentActivities = activities
                .OrderByDescending(a => a.CreatedAt)
                .Take(8)
                .Select(a => new
                {
                    id = a.Id.ToString(),
                    type = a.Type,
                    subject = a.Subject,
                    isCompleted = a.IsCompleted,
                    createdAt = a.CreatedAt,
                    createdBy = a.CreatedBy,
                    relatedName = a.DealTitle ?? a.TicketTitle ?? a.AccountName ?? a.ContactName
                })
                .ToList();

            return Ok(new
            {
                numberOfAccounts = accountsCount,
                numberOfContacts = contactsCount,
                numberOfTicketsClosed = ticketsClosed,
                numberOfTicketsOpen = ticketsOpen,
                numberOfActiveDeals = activeDeals.Count,
                totalPipelineValue = activeDeals.Sum(d => d.Value),
                weightedPipelineValue = activeDeals.Sum(d => d.Value * d.Probability / 100m),
                wonDealsCount = wonDeals.Count,
                wonDealsValue = wonDeals.Sum(d => d.Value),
                openTasksCount = openTasks.Count,
                overdueTasksCount,
                ticketsByStatus,
                ticketsByPriority,
                dealsByStage,
                ticketsTrend,
                myOpenTickets = myOpenTicketsQuery,
                upcomingTasks,
                recentActivities
            });
        }
    }
}
