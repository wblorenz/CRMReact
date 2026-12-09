using CRMReact.Data.Accounts.Repositories;
using CRMReact.Data.Activities.Repositories;
using CRMReact.Data.Contacts.Repositories;
using CRMReact.Data.Deals.Repositories;
using CRMReact.Data.Tickets.Repositories;
using CRMReact.Data.Users.Repositories;
using CRMReact.Domain.Accounts.Repositories;
using CRMReact.Domain.Activities.Repositories;
using CRMReact.Domain.Base.Interfaces;
using CRMReact.Domain.Contacts.Repositories;
using CRMReact.Domain.Deals.Repositories;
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

        private IDealRepository? _deals;
        public IDealRepository Deals => _deals ??= new DealRepository(crmContext);

        private IActivityRepository? _activities;
        public IActivityRepository Activities => _activities ??= new ActivityRepository(crmContext);

        private readonly CRMContext crmContext;
        public UnitOfWork(CRMContext context) => crmContext = context;
        public Task<int> Commit()
        {
            return crmContext.SaveChangesAsync();
        }

        public void Dispose() => crmContext.Dispose();
    }
}
