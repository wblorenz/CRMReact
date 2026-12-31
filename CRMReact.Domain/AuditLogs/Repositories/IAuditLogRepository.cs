using CRMReact.Domain.AuditLogs.Entities;
using CRMReact.Domain.Base.Interfaces;

namespace CRMReact.Domain.AuditLogs.Repositories
{
    public interface IAuditLogRepository : IRepository<AuditLog>
    {
    }
}
