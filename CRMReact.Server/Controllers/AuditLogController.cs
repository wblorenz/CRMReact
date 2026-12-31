using CRMReact.Domain.Base.Interfaces;
using CRMReact.DTOs.DTOs;
using CRMReact.Server.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CRMReact.Server.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class AuditLogController : ControllerBase
    {
        private readonly IUnitOfWork _unitOfWork;

        public AuditLogController(IUnitOfWork unitOfWork)
        {
            _unitOfWork = unitOfWork;
        }

        [HttpGet]
        public async Task<ActionResult> GetHistory(
            [FromQuery] string entityType,
            [FromQuery] Guid entityId,
            CancellationToken cancellationToken = default)
        {
            if (string.IsNullOrWhiteSpace(entityType) || entityId == Guid.Empty)
            {
                return BadRequest("entityType and entityId are required.");
            }

            var logs = await _unitOfWork.AuditLogs
                .FindByExpression(a => a.EntityType == entityType && a.EntityId == entityId)
                .AsNoTrackingSafe()
                .OrderByDescending(a => a.ChangedAt)
                .Take(100)
                .Select(a => new AuditLogDTO
                {
                    Id = a.Id.ToString(),
                    EntityType = a.EntityType,
                    EntityId = a.EntityId.ToString(),
                    Action = a.Action,
                    FieldName = a.FieldName,
                    OldValue = a.OldValue,
                    NewValue = a.NewValue,
                    ChangedBy = a.ChangedBy,
                    ChangedAt = a.ChangedAt
                })
                .ToListSafeAsync(cancellationToken);

            return Ok(logs);
        }
    }
}
