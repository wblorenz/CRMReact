using CRMReact.Domain.Activities.Entities;
using CRMReact.Domain.Activities.Repositories;
using Microsoft.EntityFrameworkCore;
using System;
using System.Linq;
using System.Linq.Expressions;
using System.Threading.Tasks;

namespace CRMReact.Data.Activities.Repositories
{
    internal class ActivityRepository : IActivityRepository
    {
        private readonly CRMContext _context;
        public ActivityRepository(CRMContext context)
        {
            _context = context;
        }

        public void Add(Activity entity) => _context.Activities.Add(entity);

        public void Delete(Activity entity) => _context.Activities.Remove(entity);

        public IQueryable<Activity> FindByExpression(Expression<Func<Activity, bool>> expression) =>
            _context.Activities.Where(expression);

        public Task<Activity?> GetByIdAsync(Guid id) =>
            _context.Activities.FirstOrDefaultAsync(x => x.Id == id);

        public void Update(Activity entity) => _context.Activities.Update(entity);
    }
}
