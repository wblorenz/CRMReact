using CRMReact.Domain.Accounts.Entities;
using CRMReact.Domain.Activities.Entities;
using CRMReact.Domain.Base.Interfaces;
using CRMReact.Domain.Deals.Entities;
using CRMReact.Domain.Tickets.Entities;

namespace CRMReact.Server.Services
{
    public interface IAutomationEngine
    {
        Task OnDealWonAsync(Deal deal, CancellationToken cancellationToken = default);
        Task OnTicketCreatedAsync(Ticket ticket, CancellationToken cancellationToken = default);
        Task OnAccountCreatedAsync(Account account, CancellationToken cancellationToken = default);
    }

    public class AutomationEngine : IAutomationEngine
    {
        private readonly IUnitOfWork _unitOfWork;
        private readonly INotificationService? _notificationService;
        private readonly ILogger<AutomationEngine>? _logger;

        public AutomationEngine(
            IUnitOfWork unitOfWork,
            INotificationService? notificationService = null,
            ILogger<AutomationEngine>? logger = null)
        {
            _unitOfWork = unitOfWork;
            _notificationService = notificationService;
            _logger = logger;
        }

        private static string Clamp(string text, int max) => text.Length <= max ? text : text[..max];

        public async Task OnDealWonAsync(Deal deal, CancellationToken cancellationToken = default)
        {
            try
            {
                var rules = await _unitOfWork.AutomationRules
                    .FindByExpression(r => r.IsActive && r.TriggerType == "DealWon")
                    .AsNoTrackingSafe()
                    .ToListSafeAsync(cancellationToken);

                if (rules.Count == 0) return;

                bool needsCommit = false;
                var pendingNotifications = new List<(Guid? TargetUserId, string Title, string Message, string Type, string Link)>();

                foreach (var rule in rules)
                {
                    switch (rule.ActionType)
                    {
                        case "SetAccountCustomer":
                            if (deal.AccountId.HasValue)
                            {
                                var acc = await _unitOfWork.Accounts.GetByIdAsync(deal.AccountId.Value);
                                if (acc != null && acc.Status != "Customer")
                                {
                                    acc.Status = "Customer";
                                    needsCommit = true;
                                }
                            }
                            break;

                        case "CreateFollowUpTask":
                            _unitOfWork.Activities.Add(new Activity
                            {
                                Id = Guid.NewGuid(),
                                Type = "Task",
                                Subject = Clamp($"Onboarding kickoff: {deal.Title}", 200),
                                Description = Clamp($"Automatically created by rule '{rule.Name}' when deal was marked Won.", 4000),
                                DueDate = DateTime.UtcNow.Date.AddDays(3),
                                IsCompleted = false,
                                AccountId = deal.AccountId,
                                ContactId = deal.ContactId,
                                DealId = deal.Id,
                                OwnerId = deal.OwnerId
                            });
                            needsCommit = true;
                            break;

                        case "SendNotification":
                            pendingNotifications.Add((
                                deal.OwnerId,
                                $"Deal Won: {deal.Title}",
                                $"Deal '{deal.Title}' ({deal.Currency} {deal.Value:N2}) was marked Won.",
                                "Deal",
                                $"/deals/{deal.Id}"));
                            break;
                    }
                }

                if (needsCommit)
                {
                    await _unitOfWork.Commit();
                }

                foreach (var n in pendingNotifications)
                {
                    await NotifyOwnerOrAdminsAsync(n.TargetUserId, n.Title, n.Message, n.Type, n.Link, cancellationToken);
                }
            }
            catch (Exception ex)
            {
                _logger?.LogError(ex, "Automation rule execution failed for OnDealWonAsync (DealId={DealId})", deal.Id);
            }
        }

        public async Task OnTicketCreatedAsync(Ticket ticket, CancellationToken cancellationToken = default)
        {
            if (!string.Equals(ticket.Priority, "Urgent", StringComparison.OrdinalIgnoreCase))
            {
                return;
            }

            try
            {
                var rules = await _unitOfWork.AutomationRules
                    .FindByExpression(r => r.IsActive && r.TriggerType == "TicketUrgentCreated")
                    .AsNoTrackingSafe()
                    .ToListSafeAsync(cancellationToken);

                if (rules.Count == 0) return;

                bool needsCommit = false;
                var pendingNotifications = new List<(Guid? TargetUserId, string Title, string Message, string Type, string Link)>();

                foreach (var rule in rules)
                {
                    switch (rule.ActionType)
                    {
                        case "SetTicketSla24h":
                            if (!ticket.DueDate.HasValue)
                            {
                                var tracked = await _unitOfWork.Tickets.GetByIdAsync(ticket.Id);
                                if (tracked != null)
                                {
                                    tracked.DueDate = DateTime.UtcNow.Date.AddDays(1);
                                    needsCommit = true;
                                }
                            }
                            break;

                        case "CreateFollowUpTask":
                            _unitOfWork.Activities.Add(new Activity
                            {
                                Id = Guid.NewGuid(),
                                Type = "Task",
                                Subject = Clamp($"Urgent SLA follow-up: {ticket.Title}", 200),
                                Description = Clamp($"Automatically created by rule '{rule.Name}'.", 4000),
                                DueDate = DateTime.UtcNow.Date.AddDays(1),
                                IsCompleted = false,
                                TicketId = ticket.Id,
                                ContactId = ticket.ContactId,
                                OwnerId = ticket.AssignedToUserId
                            });
                            needsCommit = true;
                            break;

                        case "SendNotification":
                            pendingNotifications.Add((
                                ticket.AssignedToUserId,
                                $"Urgent Ticket: {ticket.Title}",
                                $"Urgent ticket '{ticket.Title}' requires immediate attention.",
                                "Ticket",
                                $"/tickets/{ticket.Id}"));
                            break;
                    }
                }

                if (needsCommit)
                {
                    await _unitOfWork.Commit();
                }

                foreach (var n in pendingNotifications)
                {
                    await NotifyOwnerOrAdminsAsync(n.TargetUserId, n.Title, n.Message, n.Type, n.Link, cancellationToken);
                }
            }
            catch (Exception ex)
            {
                _logger?.LogError(ex, "Automation rule execution failed for OnTicketCreatedAsync (TicketId={TicketId})", ticket.Id);
            }
        }

        public async Task OnAccountCreatedAsync(Account account, CancellationToken cancellationToken = default)
        {
            try
            {
                var rules = await _unitOfWork.AutomationRules
                    .FindByExpression(r => r.IsActive && r.TriggerType == "AccountCreated")
                    .AsNoTrackingSafe()
                    .ToListSafeAsync(cancellationToken);

                if (rules.Count == 0) return;

                bool needsCommit = false;
                var pendingNotifications = new List<(Guid? TargetUserId, string Title, string Message, string Type, string Link)>();

                foreach (var rule in rules)
                {
                    switch (rule.ActionType)
                    {
                        case "CreateFollowUpTask":
                            _unitOfWork.Activities.Add(new Activity
                            {
                                Id = Guid.NewGuid(),
                                Type = "Task",
                                Subject = Clamp($"Intro call with {account.Name}", 200),
                                Description = Clamp($"Automatically created by rule '{rule.Name}'.", 4000),
                                DueDate = DateTime.UtcNow.Date.AddDays(2),
                                IsCompleted = false,
                                AccountId = account.Id,
                                OwnerId = account.OwnerId
                            });
                            needsCommit = true;
                            break;

                        case "SendNotification":
                            pendingNotifications.Add((
                                account.OwnerId,
                                $"New Account: {account.Name}",
                                $"Account '{account.Name}' was added to the CRM.",
                                "Automation",
                                $"/accounts/{account.Id}"));
                            break;
                    }
                }

                if (needsCommit)
                {
                    await _unitOfWork.Commit();
                }

                foreach (var n in pendingNotifications)
                {
                    await NotifyOwnerOrAdminsAsync(n.TargetUserId, n.Title, n.Message, n.Type, n.Link, cancellationToken);
                }
            }
            catch (Exception ex)
            {
                _logger?.LogError(ex, "Automation rule execution failed for OnAccountCreatedAsync (AccountId={AccountId})", account.Id);
            }
        }

        private async Task NotifyOwnerOrAdminsAsync(Guid? targetUserId, string title, string message, string type, string link, CancellationToken cancellationToken)
        {
            if (_notificationService == null) return;

            if (targetUserId.HasValue)
            {
                await _notificationService.NotifyUserAsync(targetUserId.Value, title, message, type, link, cancellationToken);
                return;
            }

            var adminIds = await _unitOfWork.Users
                .FindByExpression(u => u.IsActive && u.Role == "Admin")
                .AsNoTrackingSafe()
                .Select(u => u.Id)
                .ToListSafeAsync(cancellationToken);

            foreach (var adminId in adminIds)
            {
                await _notificationService.NotifyUserAsync(adminId, title, message, type, link, cancellationToken);
            }
        }
    }
}
