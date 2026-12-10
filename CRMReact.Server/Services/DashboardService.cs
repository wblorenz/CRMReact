using CRMReact.Domain.Base.Interfaces;
using System.Globalization;

namespace CRMReact.Server.Services
{
    public interface IDashboardService
    {
        Task<object> GetDashboardMetricsAsync(Guid? currentUserId, CancellationToken cancellationToken = default);
    }

    public class DashboardService : IDashboardService
    {
        private readonly IUnitOfWork _unitOfWork;

        public DashboardService(IUnitOfWork unitOfWork)
        {
            _unitOfWork = unitOfWork;
        }

        public async Task<object> GetDashboardMetricsAsync(Guid? currentUserId, CancellationToken cancellationToken = default)
        {
            var now = DateTime.UtcNow;
            var today = now.Date;
            var sixMonthsAgo = new DateTime(today.Year, today.Month, 1).AddMonths(-5);

            var accountsCount = await _unitOfWork.Accounts.FindByExpression(x => true).AsNoTrackingSafe().CountSafeAsync(cancellationToken);
            var contactsCount = await _unitOfWork.Contacts.FindByExpression(x => true).AsNoTrackingSafe().CountSafeAsync(cancellationToken);

            // Push ticket aggregations to SQL where possible
            var ticketStatusCounts = await _unitOfWork.Tickets
                .FindByExpression(x => true)
                .AsNoTrackingSafe()
                .GroupBy(t => t.Status)
                .Select(g => new { Status = g.Key, Count = g.Count() })
                .ToListSafeAsync(cancellationToken);

            var ticketPriorityCounts = await _unitOfWork.Tickets
                .FindByExpression(x => true)
                .AsNoTrackingSafe()
                .GroupBy(t => t.Priority)
                .Select(g => new { Priority = g.Key, Count = g.Count() })
                .ToListSafeAsync(cancellationToken);

            var ticketsClosed = await _unitOfWork.Tickets
                .FindByExpression(t => t.Status == "Resolved" || t.Status == "Closed" || (t.Status == "Open" && t.Solution != null && t.Solution != ""))
                .AsNoTrackingSafe()
                .CountSafeAsync(cancellationToken);

            var totalTickets = ticketStatusCounts.Sum(x => x.Count);
            var ticketsOpen = Math.Max(0, totalTickets - ticketsClosed);

            // Trend: only fetch lightweight dates/status for the last 6 months
            var recentTicketDates = await _unitOfWork.Tickets
                .FindByExpression(t => (t.Date ?? t.CreatedAt) >= sixMonthsAgo)
                .AsNoTrackingSafe()
                .Select(t => new { Date = t.Date ?? t.CreatedAt, t.Status, HasSolution = t.Solution != null && t.Solution != "" })
                .ToListSafeAsync(cancellationToken);

            // Deal stage breakdown pushed to SQL (cast decimal -> double for SQLite compatibility)
            var dealStageAggs = await _unitOfWork.Deals
                .FindByExpression(x => true)
                .AsNoTrackingSafe()
                .GroupBy(d => d.Stage)
                .Select(g => new
                {
                    Stage = g.Key,
                    Count = g.Count(),
                    TotalValue = g.Sum(d => (double)d.Value),
                    WeightedValue = g.Sum(d => (double)d.Value * d.Probability / 100.0)
                })
                .ToListSafeAsync(cancellationToken);

            var activeDealAggs = dealStageAggs.Where(d => d.Stage != "Won" && d.Stage != "Lost").ToList();
            var wonDealAgg = dealStageAggs.FirstOrDefault(d => d.Stage == "Won");

            var openTasksCount = await _unitOfWork.Activities
                .FindByExpression(a => !a.IsCompleted && (a.Type == "Task" || a.DueDate != null))
                .AsNoTrackingSafe()
                .CountSafeAsync(cancellationToken);

            var overdueTasksCount = await _unitOfWork.Activities
                .FindByExpression(a => !a.IsCompleted && a.DueDate != null && a.DueDate.Value.Date < today)
                .AsNoTrackingSafe()
                .CountSafeAsync(cancellationToken);

            var statusOrder = new[] { "Open", "InProgress", "Waiting", "Resolved", "Closed" };
            var ticketsByStatus = statusOrder.Select(s => new
            {
                label = s,
                count = ticketStatusCounts.FirstOrDefault(x => x.Status == s)?.Count ?? 0
            }).ToList();

            var priorityOrder = new[] { "Urgent", "High", "Medium", "Low" };
            var ticketsByPriority = priorityOrder.Select(p => new
            {
                label = p,
                count = ticketPriorityCounts.FirstOrDefault(x => x.Priority == p)?.Count ?? 0
            }).ToList();

            var stageOrder = new[] { "Lead", "Qualified", "Proposal", "Negotiation", "Won", "Lost" };
            var dealsByStage = stageOrder.Select(stage =>
            {
                var agg = dealStageAggs.FirstOrDefault(d => d.Stage == stage);
                return new
                {
                    stage,
                    count = agg?.Count ?? 0,
                    totalValue = Math.Round((decimal)(agg?.TotalValue ?? 0), 2)
                };
            }).ToList();

            var ticketsTrend = Enumerable.Range(0, 6)
                .Select(i => today.AddMonths(-(5 - i)))
                .Select(monthDate =>
                {
                    var mTickets = recentTicketDates.Where(t =>
                        t.Date.Year == monthDate.Year && t.Date.Month == monthDate.Month).ToList();

                    return new
                    {
                        month = monthDate.ToString("MMM", CultureInfo.InvariantCulture),
                        opened = mTickets.Count,
                        resolved = mTickets.Count(t => t.Status == "Resolved" || t.Status == "Closed" || (t.Status == "Open" && t.HasSolution))
                    };
                })
                .ToList();

            var myOpenTickets = await _unitOfWork.Tickets
                .FindByExpression(t => t.Status != "Resolved" && t.Status != "Closed" && !(t.Status == "Open" && t.Solution != null && t.Solution != ""))
                .AsNoTrackingSafe()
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
                    contact = t.Contact != null ? t.Contact.Name : null,
                    assignedToUserName = t.AssignedToUser != null ? t.AssignedToUser.Name : null,
                    isAssignedToMe = currentUserId.HasValue && t.AssignedToUserId == currentUserId.Value
                })
                .ToListSafeAsync(cancellationToken);

            var upcomingTasks = await _unitOfWork.Activities
                .FindByExpression(a => !a.IsCompleted && (a.Type == "Task" || a.DueDate != null))
                .AsNoTrackingSafe()
                .OrderBy(a => a.DueDate ?? DateTime.MaxValue)
                .Take(6)
                .Select(a => new
                {
                    id = a.Id.ToString(),
                    type = a.Type,
                    subject = a.Subject,
                    dueDate = a.DueDate,
                    isOverdue = a.DueDate.HasValue && a.DueDate.Value.Date < today,
                    relatedName = a.Deal != null ? a.Deal.Title
                        : a.Ticket != null ? a.Ticket.Title
                        : a.Account != null ? a.Account.Name
                        : a.Contact != null ? a.Contact.Name : null
                })
                .ToListSafeAsync(cancellationToken);

            var recentActivities = await _unitOfWork.Activities
                .FindByExpression(x => true)
                .AsNoTrackingSafe()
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
                    relatedName = a.Deal != null ? a.Deal.Title
                        : a.Ticket != null ? a.Ticket.Title
                        : a.Account != null ? a.Account.Name
                        : a.Contact != null ? a.Contact.Name : null
                })
                .ToListSafeAsync(cancellationToken);

            return new
            {
                numberOfAccounts = accountsCount,
                numberOfContacts = contactsCount,
                numberOfTicketsClosed = ticketsClosed,
                numberOfTicketsOpen = ticketsOpen,
                numberOfActiveDeals = activeDealAggs.Sum(d => d.Count),
                totalPipelineValue = Math.Round((decimal)activeDealAggs.Sum(d => d.TotalValue), 2),
                weightedPipelineValue = Math.Round((decimal)activeDealAggs.Sum(d => d.WeightedValue), 2),
                wonDealsCount = wonDealAgg?.Count ?? 0,
                wonDealsValue = Math.Round((decimal)(wonDealAgg?.TotalValue ?? 0), 2),
                openTasksCount,
                overdueTasksCount,
                ticketsByStatus,
                ticketsByPriority,
                dealsByStage,
                ticketsTrend,
                myOpenTickets,
                upcomingTasks,
                recentActivities
            };
        }
    }
}
