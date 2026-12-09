using CRMReact.Domain.Accounts.Repositories;
using CRMReact.Domain.Activities.Repositories;
using CRMReact.Domain.Contacts.Repositories;
using CRMReact.Domain.Deals.Repositories;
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
        IDealRepository Deals { get; }
        IActivityRepository Activities { get; }
        Task<int> Commit();
    }
}
