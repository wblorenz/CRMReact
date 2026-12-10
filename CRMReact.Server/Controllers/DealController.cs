using AutoMapper;
using CRMReact.Domain.Base.Interfaces;
using CRMReact.Domain.Deals.Entities;
using CRMReact.DTOs.DTOs;
using CRMReact.Server.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Linq.Expressions;

namespace CRMReact.Server.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class DealController : AppController<Deal, DealDTO>
    {
        private readonly IDealService _dealService;

        public DealController(IUnitOfWork unitOfWork, IMapper mapper, IDealService? dealService = null)
            : base(unitOfWork, unitOfWork.Deals, mapper)
        {
            _dealService = dealService ?? new DealService(unitOfWork);
        }

        protected override Expression<Func<Deal, DealDTO>> SelectExpression => x => new DealDTO
        {
            Id = x.Id.ToString(),
            Title = x.Title,
            Stage = x.Stage,
            Value = x.Value,
            Probability = x.Probability,
            ExpectedCloseDate = x.ExpectedCloseDate,
            AccountId = x.AccountId.HasValue ? x.AccountId.ToString() : null,
            AccountName = x.Account != null ? x.Account.Name : null,
            ContactId = x.ContactId.HasValue ? x.ContactId.ToString() : null,
            ContactName = x.Contact != null ? x.Contact.Name : null,
            OwnerId = x.OwnerId.HasValue ? x.OwnerId.ToString() : null,
            OwnerName = x.Owner != null ? x.Owner.Name : null,
            Notes = x.Notes,
            CreatedAt = x.CreatedAt,
            UpdatedAt = x.UpdatedAt,
            CreatedBy = x.CreatedBy
        };

        protected override Expression<Func<Deal, bool>> FindByExpression(string? filter)
        {
            return string.IsNullOrWhiteSpace(filter)
                ? x => true
                : x => x.Title.Contains(filter)
                    || (x.Notes != null && x.Notes.Contains(filter))
                    || (x.Account != null && x.Account.Name.Contains(filter))
                    || (x.Contact != null && x.Contact.Name.Contains(filter));
        }

        protected override IQueryable<Deal> ApplyAdditionalFilters(IQueryable<Deal> query)
        {
            var stage = Request?.Query["stage"].ToString();
            if (!string.IsNullOrWhiteSpace(stage) && !string.Equals(stage, "all", StringComparison.OrdinalIgnoreCase))
            {
                if (string.Equals(stage, "active", StringComparison.OrdinalIgnoreCase))
                {
                    query = query.Where(x => x.Stage != "Won" && x.Stage != "Lost");
                }
                else
                {
                    query = query.Where(x => x.Stage == stage);
                }
            }

            var accountId = Request?.Query["accountId"].ToString();
            if (Guid.TryParse(accountId, out var accGuid))
            {
                query = query.Where(x => x.AccountId == accGuid);
            }

            var contactId = Request?.Query["contactId"].ToString();
            if (Guid.TryParse(contactId, out var conGuid))
            {
                query = query.Where(x => x.ContactId == conGuid);
            }

            var ownerId = Request?.Query["ownerId"].ToString();
            if (Guid.TryParse(ownerId, out var ownGuid))
            {
                query = query.Where(x => x.OwnerId == ownGuid);
            }

            return query;
        }

        protected override IQueryable<Deal> ApplySorting(IQueryable<Deal> query, string? sortBy, string? sortDir)
        {
            bool desc = string.Equals(sortDir, "desc", StringComparison.OrdinalIgnoreCase);
            return (sortBy?.ToLowerInvariant()) switch
            {
                "title" => desc ? query.OrderByDescending(x => x.Title) : query.OrderBy(x => x.Title),
                "stage" => desc ? query.OrderByDescending(x => x.Stage) : query.OrderBy(x => x.Stage),
                "value" => desc ? query.OrderByDescending(x => (double)x.Value) : query.OrderBy(x => (double)x.Value),
                "probability" => desc ? query.OrderByDescending(x => x.Probability) : query.OrderBy(x => x.Probability),
                "expectedclosedate" => desc ? query.OrderByDescending(x => x.ExpectedCloseDate) : query.OrderBy(x => x.ExpectedCloseDate),
                _ => query.OrderByDescending(x => x.CreatedAt)
            };
        }

        public class UpdateStageRequest
        {
            public string Stage { get; set; } = "Lead";
        }

        [HttpPatch("{id:guid}/stage")]
        [Authorize]
        public async Task<ActionResult> UpdateStage(Guid id, [FromBody] UpdateStageRequest request, CancellationToken cancellationToken = default)
        {
            var deal = await _dealService.UpdateStageAsync(id, request.Stage, cancellationToken);
            if (deal == null)
            {
                return NotFound();
            }

            var dto = await Repository.FindByExpression(x => x.Id == id).AsNoTrackingSafe().Select(SelectExpression).FirstOrDefaultSafeAsync(cancellationToken);
            return Ok(dto ?? Mapper.Map<DealDTO>(deal));
        }

        [HttpGet("export")]
        [Authorize]
        public async Task<IActionResult> ExportCsv(string? filter = null, string? sortBy = null, string? sortDir = null, CancellationToken cancellationToken = default)
        {
            var query = ApplySorting(ApplyAdditionalFilters(Repository.FindByExpression(FindByExpression(filter))).AsNoTrackingSafe(), sortBy, sortDir);
            var rows = await query.Select(SelectExpression).ToListSafeAsync(cancellationToken);
            var bytes = CsvExportHelper.ToCsvBytes(
                rows,
                ("Title", r => r.Title),
                ("Stage", r => r.Stage),
                ("Value", r => r.Value),
                ("Probability", r => r.Probability),
                ("ExpectedCloseDate", r => r.ExpectedCloseDate),
                ("Account", r => r.AccountName),
                ("Contact", r => r.ContactName),
                ("Owner", r => r.OwnerName),
                ("CreatedAt", r => r.CreatedAt)
            );
            return File(bytes, "text/csv", $"deals-{DateTime.UtcNow:yyyyMMdd}.csv");
        }
    }
}
