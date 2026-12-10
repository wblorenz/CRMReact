using AutoMapper;
using CRMReact.Domain.Base.Interfaces;
using CRMReact.DTOs;
using CRMReact.DTOs.Interfaces;
using CRMReact.Server.DTOs;
using CRMReact.Server.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Linq.Expressions;

namespace CRMReact.Server.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public abstract class AppController<TEntity, TDTO> : ControllerBase
        where TEntity : class, IEntity
        where TDTO : IDTO
    {
        protected IUnitOfWork UnitOfWork;
        protected IRepository<TEntity> Repository;
        protected IMapper Mapper;

        public AppController(IUnitOfWork unitOfWork, IRepository<TEntity> repository, IMapper mapper)
        {
            this.UnitOfWork = unitOfWork;
            this.Repository = repository;
            this.Mapper = mapper;
        }

        protected abstract Expression<Func<TEntity, TDTO>> SelectExpression { get; }
        protected abstract Expression<Func<TEntity, bool>> FindByExpression(string? filter);

        protected virtual IQueryable<TEntity> ApplyAdditionalFilters(IQueryable<TEntity> query)
        {
            return query;
        }

        protected virtual IQueryable<TEntity> ApplySorting(IQueryable<TEntity> query, string? sortBy, string? sortDir)
        {
            bool desc = string.Equals(sortDir, "desc", StringComparison.OrdinalIgnoreCase);
            return desc
                ? query.OrderByDescending(x => x.CreatedAt)
                : query.OrderBy(x => x.CreatedAt);
        }

        [HttpGet]
        [Authorize]
        public async Task<ReturnFromGetAllEntities<TDTO>> GetAllEntities(
            string? filter,
            int? from,
            int? to,
            string? sortBy = null,
            string? sortDir = null,
            CancellationToken cancellationToken = default)
        {
            var filteredQuery = ApplyAdditionalFilters(Repository.FindByExpression(FindByExpression(filter))).AsNoTrackingSafe();
            var sortedQuery = ApplySorting(filteredQuery, sortBy, sortDir);

            int skip = Math.Max(0, from.GetValueOrDefault(0));
            int take = to.HasValue ? Math.Max(0, to.Value - skip) : int.MaxValue;

            var count = await filteredQuery.CountSafeAsync(cancellationToken);
            var entities = await sortedQuery.Skip(skip).Take(take).Select(SelectExpression).ToListSafeAsync(cancellationToken);

            return new ReturnFromGetAllEntities<TDTO>
            {
                Count = count,
                Entities = entities
            };
        }

        [HttpPut]
        [Authorize]
        public virtual async Task<ActionResult> Edit([FromBody] TDTO dto, CancellationToken cancellationToken = default)
        {
            if (!Guid.TryParse(dto.Id ?? "", out var localGuid))
            {
                return NotFound();
            }
            var acc = await Repository.FindByExpression(x => x.Id == localGuid).FirstOrDefaultSafeAsync(cancellationToken);
            if (acc == null)
            {
                return NotFound();
            }
            Mapper.Map(dto, acc, x =>
            {
                x.Items[DTOConfiguration.ContextKey] = this.UnitOfWork;
            });
            await this.UnitOfWork.Commit();
            var updatedDto = await Repository.FindByExpression(x => x.Id == localGuid).AsNoTrackingSafe().Select(SelectExpression).FirstOrDefaultSafeAsync(cancellationToken);
            return Ok(updatedDto ?? Mapper.Map<TDTO>(acc));
        }

        [HttpDelete("{id?}")]
        [Authorize]
        public virtual async Task<ActionResult> Delete(Guid? id, CancellationToken cancellationToken = default)
        {
            var acc = await Repository.FindByExpression(x => x.Id == id).FirstOrDefaultSafeAsync(cancellationToken);
            if (acc == null)
            {
                return NotFound();
            }
            var dto = Mapper.Map<TDTO>(acc);
            Repository.Delete(acc);
            try
            {
                await this.UnitOfWork.Commit();
            }
            catch (Exception e)
            {
                return Problem("Unable to Delete " + e.Message, e.ToString());
            }
            return Ok(dto);
        }

        [HttpGet("{id:guid}")]
        [Authorize]
        public virtual async Task<ActionResult> Get(Guid id, CancellationToken cancellationToken = default)
        {
            var acc = await Repository.FindByExpression(x => x.Id == id).AsNoTrackingSafe().Select(SelectExpression).FirstOrDefaultSafeAsync(cancellationToken);
            if (acc == null)
            {
                return NotFound();
            }
            return Ok(acc);
        }

        [HttpPost]
        [Authorize]
        public virtual async Task<ActionResult> Insert([FromBody] TDTO dto, CancellationToken cancellationToken = default)
        {
            var acc = Mapper.Map<TEntity>(dto, x =>
            {
                x.Items[DTOConfiguration.ContextKey] = this.UnitOfWork;
            });
            Repository.Add(acc);
            await this.UnitOfWork.Commit();
            var createdDto = await Repository.FindByExpression(x => x.Id == acc.Id).AsNoTrackingSafe().Select(SelectExpression).FirstOrDefaultSafeAsync(cancellationToken);
            return Ok(createdDto ?? Mapper.Map<TDTO>(acc));
        }
    }
}
