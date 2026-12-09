using CRMReact.Domain.Deals.Entities;
using CRMReact.Domain.Deals.Repositories;
using Microsoft.EntityFrameworkCore;
using System;
using System.Linq;
using System.Linq.Expressions;
using System.Threading.Tasks;

namespace CRMReact.Data.Deals.Repositories
{
    internal class DealRepository : IDealRepository
    {
        private readonly CRMContext _context;
        public DealRepository(CRMContext context)
        {
            _context = context;
        }

        public void Add(Deal entity) => _context.Deals.Add(entity);

        public void Delete(Deal entity) => _context.Deals.Remove(entity);

        public IQueryable<Deal> FindByExpression(Expression<Func<Deal, bool>> expression) =>
            _context.Deals.Where(expression);

        public Task<Deal?> GetByIdAsync(Guid id) =>
            _context.Deals.FirstOrDefaultAsync(x => x.Id == id);

        public void Update(Deal entity) => _context.Deals.Update(entity);
    }
}
