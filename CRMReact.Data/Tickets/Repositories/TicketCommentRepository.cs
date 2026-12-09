using CRMReact.Domain.Tickets.Entities;
using CRMReact.Domain.Tickets.Repositories;
using Microsoft.EntityFrameworkCore;
using System;
using System.Linq;
using System.Linq.Expressions;
using System.Threading.Tasks;

namespace CRMReact.Data.Tickets.Repositories
{
    internal class TicketCommentRepository : ITicketCommentRepository
    {
        private readonly CRMContext _context;
        public TicketCommentRepository(CRMContext context)
        {
            _context = context;
        }

        public void Add(TicketComment entity) => _context.TicketComments.Add(entity);

        public void Delete(TicketComment entity) => _context.TicketComments.Remove(entity);

        public IQueryable<TicketComment> FindByExpression(Expression<Func<TicketComment, bool>> expression) =>
            _context.TicketComments.Where(expression);

        public Task<TicketComment?> GetByIdAsync(Guid id) =>
            _context.TicketComments.FirstOrDefaultAsync(x => x.Id == id);

        public void Update(TicketComment entity) => _context.TicketComments.Update(entity);
    }
}
