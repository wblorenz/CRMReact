using CRMReact.Data.Base;
using CRMReact.Domain.Attachments.Entities;
using CRMReact.Domain.Attachments.Repositories;
using CRMReact.Domain.AuditLogs.Entities;
using CRMReact.Domain.AuditLogs.Repositories;
using CRMReact.Domain.Automations.Entities;
using CRMReact.Domain.Automations.Repositories;
using CRMReact.Domain.Deals.Entities;
using CRMReact.Domain.Deals.Repositories;
using CRMReact.Domain.EmailTemplates.Entities;
using CRMReact.Domain.EmailTemplates.Repositories;
using CRMReact.Domain.Notifications.Entities;
using CRMReact.Domain.Notifications.Repositories;
using CRMReact.Domain.Products.Entities;
using CRMReact.Domain.Products.Repositories;
using CRMReact.Domain.Users.Entities;
using CRMReact.Domain.Users.Repositories;

namespace CRMReact.Data.Repositories
{
    internal class AttachmentRepository(CRMContext context) : EfRepository<Attachment>(context), IAttachmentRepository { }
    internal class AuditLogRepository(CRMContext context) : EfRepository<AuditLog>(context), IAuditLogRepository { }
    internal class ProductRepository(CRMContext context) : EfRepository<Product>(context), IProductRepository { }
    internal class DealLineItemRepository(CRMContext context) : EfRepository<DealLineItem>(context), IDealLineItemRepository { }
    internal class EmailTemplateRepository(CRMContext context) : EfRepository<EmailTemplate>(context), IEmailTemplateRepository { }
    internal class NotificationRepository(CRMContext context) : EfRepository<Notification>(context), INotificationRepository { }
    internal class AutomationRuleRepository(CRMContext context) : EfRepository<AutomationRule>(context), IAutomationRuleRepository { }
    internal class LoginHistoryRepository(CRMContext context) : EfRepository<LoginHistory>(context), ILoginHistoryRepository { }
}
