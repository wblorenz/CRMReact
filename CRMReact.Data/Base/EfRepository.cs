using CRMReact.Domain.Base.Interfaces;
using Microsoft.EntityFrameworkCore;
using System;
using System.Linq;
using System.Linq.Expressions;
using System.Threading.Tasks;

namespace CRMReact.Data.Base
{
    internal class EfRepository<TEntity> : IRepository<TEntity> where TEntity : class, IEntity
    {
        protected readonly CRMContext Context;

        public EfRepository(CRMContext context)
        {
            Context = context;
        }

        public void Add(TEntity entity) => Context.Set<TEntity>().Add(entity);
        public void Delete(TEntity entity) => Context.Set<TEntity>().Remove(entity);
        public IQueryable<TEntity> FindByExpression(Expression<Func<TEntity, bool>> expression) =>
            Context.Set<TEntity>().Where(expression);
        public Task<TEntity?> GetByIdAsync(Guid id) =>
            Context.Set<TEntity>().FirstOrDefaultAsync(x => x.Id == id);
        public void Update(TEntity entity) => Context.Set<TEntity>().Update(entity);
    }
}
