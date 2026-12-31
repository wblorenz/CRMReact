using AutoMapper;
using CRMReact.Domain.Automations.Entities;
using CRMReact.Domain.Base.Interfaces;
using CRMReact.DTOs.DTOs;
using CRMReact.Server.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Linq.Expressions;

namespace CRMReact.Server.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class AutomationRuleController : AppController<AutomationRule, AutomationRuleDTO>
    {
        public AutomationRuleController(IUnitOfWork unitOfWork, IMapper mapper)
            : base(unitOfWork, unitOfWork.AutomationRules, mapper)
        {
        }

        protected override Expression<Func<AutomationRule, AutomationRuleDTO>> SelectExpression => x => new AutomationRuleDTO
        {
            Id = x.Id.ToString(),
            Name = x.Name,
            Description = x.Description,
            IsActive = x.IsActive,
            TriggerType = x.TriggerType,
            ActionType = x.ActionType,
            ActionConfigJson = x.ActionConfigJson,
            CreatedAt = x.CreatedAt,
            UpdatedAt = x.UpdatedAt,
            CreatedBy = x.CreatedBy
        };

        protected override Expression<Func<AutomationRule, bool>> FindByExpression(string? filter)
        {
            return string.IsNullOrWhiteSpace(filter)
                ? x => true
                : x => x.Name.Contains(filter) || x.TriggerType.Contains(filter) || x.ActionType.Contains(filter);
        }

        [HttpPost]
        [Authorize(Roles = "Admin")]
        public override Task<ActionResult> Insert([FromBody] AutomationRuleDTO dto, CancellationToken cancellationToken = default)
            => base.Insert(dto, cancellationToken);

        [HttpPut]
        [Authorize(Roles = "Admin")]
        public override Task<ActionResult> Edit([FromBody] AutomationRuleDTO dto, CancellationToken cancellationToken = default)
            => base.Edit(dto, cancellationToken);

        [HttpDelete("{id?}")]
        [Authorize(Roles = "Admin")]
        public override Task<ActionResult> Delete(Guid? id, CancellationToken cancellationToken = default)
            => base.Delete(id, cancellationToken);

        [HttpPatch("{id:guid}/toggle")]
        [Authorize(Roles = "Admin")]
        public async Task<ActionResult> Toggle(Guid id, CancellationToken cancellationToken = default)
        {
            var rule = await Repository.FindByExpression(x => x.Id == id).FirstOrDefaultSafeAsync(cancellationToken);
            if (rule == null) return NotFound();

            rule.IsActive = !rule.IsActive;
            await UnitOfWork.Commit();
            return Ok(Mapper.Map<AutomationRuleDTO>(rule));
        }
    }
}
