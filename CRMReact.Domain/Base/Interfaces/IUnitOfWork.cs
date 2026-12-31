using CRMReact.Domain.Accounts.Repositories;
using CRMReact.Domain.Activities.Repositories;
using CRMReact.Domain.Attachments.Repositories;
using CRMReact.Domain.AuditLogs.Repositories;
using CRMReact.Domain.Automations.Repositories;
using CRMReact.Domain.Contacts.Repositories;
using CRMReact.Domain.Deals.Repositories;
using CRMReact.Domain.EmailTemplates.Repositories;
using CRMReact.Domain.Notifications.Repositories;
using CRMReact.Domain.Products.Repositories;
using CRMReact.Domain.Tickets.Repositories;
using CRMReact.Domain.Users.Repositories;
using System;
using System.Threading.Tasks;

namespace CRMReact.Domain.Base.Interfaces
{
    public interface IUnitOfWork : IDisposable
    {
        IAccountRepository Accounts { get; }
        IContactRepository Contacts { get; }
        ITicketRepository Tickets { get; }
        ITicketCommentRepository TicketComments { get; }
        IUserRepository Users { get; }
        ILoginHistoryRepository LoginHistories { get; }
        IDealRepository Deals { get; }
        IDealLineItemRepository DealLineItems { get; }
        IActivityRepository Activities { get; }
        IAttachmentRepository Attachments { get; }
        IAuditLogRepository AuditLogs { get; }
        IProductRepository Products { get; }
        IEmailTemplateRepository EmailTemplates { get; }
        INotificationRepository Notifications { get; }
        IAutomationRuleRepository AutomationRules { get; }
        Task<int> Commit();
    }
}
