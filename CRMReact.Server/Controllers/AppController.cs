using AutoMapper;
using CRMReact.Domain.Base.Interfaces;
using CRMReact.DTOs;
using CRMReact.DTOs.Interfaces;
using CRMReact.Server.DTOs;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Linq.Expressions;

namespace CRMReact.Server.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public abstract class AppController<TEntity, TDTO> : ControllerBase
        where TEntity : IEntity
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
        public ReturnFromGetAllEntities<TDTO> GetAllEntities(string? filter, int? from, int? to, string? sortBy = null, string? sortDir = null)
        {
            var filteredQuery = ApplyAdditionalFilters(Repository.FindByExpression(FindByExpression(filter)));
            var sortedQuery = ApplySorting(filteredQuery, sortBy, sortDir);

            int skip = Math.Max(0, from.GetValueOrDefault(0));
            int take = to.HasValue ? Math.Max(0, to.Value - skip) : int.MaxValue;

            var ret = new ReturnFromGetAllEntities<TDTO>
            {
                Count = filteredQuery.Count(),
                Entities = sortedQuery.Skip(skip).Take(take).Select(SelectExpression).ToList()
            };
            return ret;
        }

        [HttpPut]
        [Authorize]
        public virtual async Task<ActionResult> Edit([FromBody] TDTO dto)
        {
            if (!Guid.TryParse(dto.Id ?? "", out var localGuid))
            {
                return NotFound();
            }
            var acc = Repository.FindByExpression(x => x.Id == localGuid).FirstOrDefault();
            if (acc == null)
            {
                return NotFound();
            }
            Mapper.Map(dto, acc, x =>
            {
                x.Items[DTOConfiguration.ContextKey] = this.UnitOfWork;
            });
            await this.UnitOfWork.Commit();
            var updatedDto = Repository.FindByExpression(x => x.Id == localGuid).Select(SelectExpression).FirstOrDefault();
            return Ok(updatedDto ?? Mapper.Map<TDTO>(acc));
        }

        [HttpDelete("{id?}")]
        [Authorize]
        public virtual async Task<ActionResult> Delete(Guid? id)
        {
            var acc = Repository.FindByExpression(x => x.Id == id).FirstOrDefault();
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
        public virtual ActionResult Get(Guid id)
        {
            var acc = Repository.FindByExpression(x => x.Id == id).Select(SelectExpression).FirstOrDefault();
            if (acc == null)
            {
                return NotFound();
            }
            return Ok(acc);
        }

        [HttpPost]
        [Authorize]
        public virtual async Task<ActionResult> Insert([FromBody] TDTO dto)
        {
            var acc = Mapper.Map<TEntity>(dto, x =>
            {
                x.Items[DTOConfiguration.ContextKey] = this.UnitOfWork;
            });
            Repository.Add(acc);
            await this.UnitOfWork.Commit();
            var createdDto = Repository.FindByExpression(x => x.Id == acc.Id).Select(SelectExpression).FirstOrDefault();
            return Ok(createdDto ?? Mapper.Map<TDTO>(acc));
        }
    }
}
