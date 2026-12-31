using CRMReact.Data.Accounts.Repositories;
using CRMReact.Data.Activities.Repositories;
using CRMReact.Data.Contacts.Repositories;
using CRMReact.Data.Deals.Repositories;
using CRMReact.Data.Repositories;
using CRMReact.Data.Tickets.Repositories;
using CRMReact.Data.Users.Repositories;
using CRMReact.Domain.Accounts.Repositories;
using CRMReact.Domain.Activities.Repositories;
using CRMReact.Domain.Attachments.Repositories;
using CRMReact.Domain.AuditLogs.Repositories;
using CRMReact.Domain.Automations.Repositories;
using CRMReact.Domain.Base.Interfaces;
using CRMReact.Domain.Contacts.Repositories;
using CRMReact.Domain.Deals.Repositories;
using CRMReact.Domain.EmailTemplates.Repositories;
using CRMReact.Domain.Notifications.Repositories;
using CRMReact.Domain.Products.Repositories;
using CRMReact.Domain.Tickets.Repositories;
using CRMReact.Domain.Users.Repositories;

namespace CRMReact.Data
{
    public class UnitOfWork : IUnitOfWork
    {
        private IAccountRepository? _accounts;
        public IAccountRepository Accounts => _accounts ??= new AccountRepository(crmContext);

        private IContactRepository? _contacts;
        public IContactRepository Contacts => _contacts ??= new ContactRepository(crmContext);

        private ITicketRepository? _tickets;
        public ITicketRepository Tickets => _tickets ??= new TicketRepository(crmContext);

        private ITicketCommentRepository? _ticketComments;
        public ITicketCommentRepository TicketComments => _ticketComments ??= new TicketCommentRepository(crmContext);

        private IUserRepository? _users;
        public IUserRepository Users => _users ??= new UserRepository(crmContext);

        private ILoginHistoryRepository? _loginHistories;
        public ILoginHistoryRepository LoginHistories => _loginHistories ??= new LoginHistoryRepository(crmContext);

        private IDealRepository? _deals;
        public IDealRepository Deals => _deals ??= new DealRepository(crmContext);

        private IDealLineItemRepository? _dealLineItems;
        public IDealLineItemRepository DealLineItems => _dealLineItems ??= new DealLineItemRepository(crmContext);

        private IActivityRepository? _activities;
        public IActivityRepository Activities => _activities ??= new ActivityRepository(crmContext);

        private IAttachmentRepository? _attachments;
        public IAttachmentRepository Attachments => _attachments ??= new AttachmentRepository(crmContext);

        private IAuditLogRepository? _auditLogs;
        public IAuditLogRepository AuditLogs => _auditLogs ??= new AuditLogRepository(crmContext);

        private IProductRepository? _products;
        public IProductRepository Products => _products ??= new ProductRepository(crmContext);

        private IEmailTemplateRepository? _emailTemplates;
        public IEmailTemplateRepository EmailTemplates => _emailTemplates ??= new EmailTemplateRepository(crmContext);

        private INotificationRepository? _notifications;
        public INotificationRepository Notifications => _notifications ??= new NotificationRepository(crmContext);

        private IAutomationRuleRepository? _automationRules;
        public IAutomationRuleRepository AutomationRules => _automationRules ??= new AutomationRuleRepository(crmContext);

        private readonly CRMContext crmContext;
        public UnitOfWork(CRMContext context) => crmContext = context;
        public Task<int> Commit() => crmContext.SaveChangesAsync();
        public void Dispose() => crmContext.Dispose();
    }
}
