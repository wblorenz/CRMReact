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
        private readonly IAutomationEngine? _automationEngine;

        public DealController(
            IUnitOfWork unitOfWork,
            IMapper mapper,
            IDealService? dealService = null,
            IAutomationEngine? automationEngine = null)
            : base(unitOfWork, unitOfWork.Deals, mapper)
        {
            _dealService = dealService ?? new DealService(unitOfWork);
            _automationEngine = automationEngine;
        }

        protected override Expression<Func<Deal, DealDTO>> SelectExpression => x => new DealDTO
        {
            Id = x.Id.ToString(),
            Title = x.Title,
            Stage = x.Stage,
            Value = x.Value,
            Currency = string.IsNullOrEmpty(x.Currency) ? "USD" : x.Currency,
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

        public override async Task<ActionResult> Insert([FromBody] DealDTO dto, CancellationToken cancellationToken = default)
        {
            var result = await base.Insert(dto, cancellationToken);
            if (result is OkObjectResult ok && ok.Value is DealDTO created
                && _automationEngine != null
                && string.Equals(created.Stage, "Won", StringComparison.OrdinalIgnoreCase)
                && Guid.TryParse(created.Id ?? "", out var createdId))
            {
                var deal = await Repository.GetByIdAsync(createdId);
                if (deal != null)
                {
                    await _automationEngine.OnDealWonAsync(deal, cancellationToken);
                }
            }
            return result;
        }

        public override async Task<ActionResult> Edit([FromBody] DealDTO dto, CancellationToken cancellationToken = default)
        {
            string? previousStage = null;
            if (Guid.TryParse(dto.Id ?? "", out var parsedId))
            {
                previousStage = await Repository.FindByExpression(d => d.Id == parsedId)
                    .AsNoTrackingSafe()
                    .Select(d => d.Stage)
                    .FirstOrDefaultSafeAsync(cancellationToken);
            }

            var result = await base.Edit(dto, cancellationToken);

            if (result is OkObjectResult && _automationEngine != null
                && !string.Equals(previousStage, "Won", StringComparison.OrdinalIgnoreCase)
                && string.Equals(dto.Stage, "Won", StringComparison.OrdinalIgnoreCase)
                && Guid.TryParse(dto.Id ?? "", out var dealGuid))
            {
                var deal = await Repository.GetByIdAsync(dealGuid);
                if (deal != null)
                {
                    await _automationEngine.OnDealWonAsync(deal, cancellationToken);
                }
            }

            return result;
        }

        public class UpdateStageRequest
        {
            public string Stage { get; set; } = "Lead";
        }

        [HttpPatch("{id:guid}/stage")]
        [Authorize]
        public async Task<ActionResult> UpdateStage(Guid id, [FromBody] UpdateStageRequest request, CancellationToken cancellationToken = default)
        {
            var previousStage = await Repository.FindByExpression(x => x.Id == id)
                .AsNoTrackingSafe()
                .Select(x => x.Stage)
                .FirstOrDefaultSafeAsync(cancellationToken);

            var deal = await _dealService.UpdateStageAsync(id, request.Stage, cancellationToken);
            if (deal == null)
            {
                return NotFound();
            }

            if (_automationEngine != null
                && !string.Equals(previousStage, "Won", StringComparison.OrdinalIgnoreCase)
                && string.Equals(deal.Stage, "Won", StringComparison.OrdinalIgnoreCase))
            {
                await _automationEngine.OnDealWonAsync(deal, cancellationToken);
            }

            var dto = await Repository.FindByExpression(x => x.Id == id).AsNoTrackingSafe().Select(SelectExpression).FirstOrDefaultSafeAsync(cancellationToken);
            return Ok(dto ?? Mapper.Map<DealDTO>(deal));
        }

        [HttpGet("{dealId:guid}/items")]
        [Authorize]
        public async Task<ActionResult> GetLineItems(Guid dealId, CancellationToken cancellationToken = default)
        {
            var items = await UnitOfWork.DealLineItems
                .FindByExpression(i => i.DealId == dealId)
                .AsNoTrackingSafe()
                .OrderBy(i => i.CreatedAt)
                .Select(i => new DealLineItemDTO
                {
                    Id = i.Id.ToString(),
                    DealId = i.DealId.ToString(),
                    ProductId = i.ProductId.HasValue ? i.ProductId.ToString() : null,
                    ProductName = i.Product != null ? i.Product.Name : null,
                    ProductSku = i.Product != null ? i.Product.Sku : null,
                    Description = i.Description,
                    Quantity = i.Quantity,
                    UnitPrice = i.UnitPrice,
                    DiscountPercent = i.DiscountPercent,
                    LineTotal = i.LineTotal,
                    CreatedAt = i.CreatedAt
                })
                .ToListSafeAsync(cancellationToken);

            return Ok(items);
        }

        [HttpPost("{dealId:guid}/items")]
        [Authorize]
        public async Task<ActionResult> AddLineItem(Guid dealId, [FromBody] DealLineItemDTO dto, CancellationToken cancellationToken = default)
        {
            var deal = await Repository.GetByIdAsync(dealId);
            if (deal == null) return NotFound("Deal not found.");

            var existingTotals = await UnitOfWork.DealLineItems
                .FindByExpression(i => i.DealId == dealId)
                .AsNoTrackingSafe()
                .Select(i => i.LineTotal)
                .ToListSafeAsync(cancellationToken);

            var item = Mapper.Map<DealLineItem>(dto);
            item.Id = Guid.NewGuid();
            item.DealId = dealId;

            UnitOfWork.DealLineItems.Add(item);
            deal.Value = Math.Round(existingTotals.Sum() + item.LineTotal, 2);
            await UnitOfWork.Commit();

            var created = await UnitOfWork.DealLineItems
                .FindByExpression(i => i.Id == item.Id)
                .AsNoTrackingSafe()
                .Select(i => new DealLineItemDTO
                {
                    Id = i.Id.ToString(),
                    DealId = i.DealId.ToString(),
                    ProductId = i.ProductId.HasValue ? i.ProductId.ToString() : null,
                    ProductName = i.Product != null ? i.Product.Name : null,
                    ProductSku = i.Product != null ? i.Product.Sku : null,
                    Description = i.Description,
                    Quantity = i.Quantity,
                    UnitPrice = i.UnitPrice,
                    DiscountPercent = i.DiscountPercent,
                    LineTotal = i.LineTotal,
                    CreatedAt = i.CreatedAt
                })
                .FirstOrDefaultSafeAsync(cancellationToken);

            return Ok(new { item = created, dealValue = deal.Value });
        }

        [HttpDelete("{dealId:guid}/items/{itemId:guid}")]
        [Authorize]
        public async Task<ActionResult> DeleteLineItem(Guid dealId, Guid itemId, CancellationToken cancellationToken = default)
        {
            var deal = await Repository.GetByIdAsync(dealId);
            if (deal == null) return NotFound("Deal not found.");

            var item = await UnitOfWork.DealLineItems
                .FindByExpression(i => i.Id == itemId && i.DealId == dealId)
                .FirstOrDefaultSafeAsync(cancellationToken);
            if (item == null) return NotFound();

            var remainingTotals = await UnitOfWork.DealLineItems
                .FindByExpression(i => i.DealId == dealId && i.Id != itemId)
                .AsNoTrackingSafe()
                .Select(i => i.LineTotal)
                .ToListSafeAsync(cancellationToken);

            UnitOfWork.DealLineItems.Delete(item);
            deal.Value = Math.Round(remainingTotals.Sum(), 2);
            await UnitOfWork.Commit();

            return Ok(new { id = itemId, dealValue = deal.Value });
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
                ("Currency", r => r.Currency),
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
