using AutoMapper;
using CRMReact.Domain.Accounts.Entities;
using CRMReact.Domain.Base.Interfaces;
using CRMReact.DTOs;
using CRMReact.Server.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Linq.Expressions;

namespace CRMReact.Server.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class AccountController : AppController<Account, AccountDTO>
    {
        private readonly IAutomationEngine? _automationEngine;

        public AccountController(IUnitOfWork unitOfWork, IMapper mapper, IAutomationEngine? automationEngine = null) : base(unitOfWork, unitOfWork.Accounts, mapper)
        {
            this.UnitOfWork = unitOfWork;
            _automationEngine = automationEngine;
        }

        public override async Task<ActionResult> Insert([FromBody] AccountDTO dto, CancellationToken cancellationToken = default)
        {
            var account = Mapper.Map<Account>(dto, x =>
            {
                x.Items[DTOConfiguration.ContextKey] = this.UnitOfWork;
            });
            Repository.Add(account);
            await UnitOfWork.Commit();

            if (_automationEngine != null)
            {
                await _automationEngine.OnAccountCreatedAsync(account, cancellationToken);
            }

            var createdDto = await Repository.FindByExpression(x => x.Id == account.Id).AsNoTrackingSafe().Select(SelectExpression).FirstOrDefaultSafeAsync(cancellationToken);
            return Ok(createdDto ?? Mapper.Map<AccountDTO>(account));
        }

        protected override Expression<Func<Account, AccountDTO>> SelectExpression => (x) => new AccountDTO
        {
            Id = x.Id.ToString(),
            Name = x.Name,
            Industry = x.Industry,
            Website = x.Website,
            Phone = x.Phone,
            Address = x.Address,
            Status = x.Status,
            Notes = x.Notes,
            OwnerId = x.OwnerId.HasValue ? x.OwnerId.ToString() : null,
            OwnerName = x.Owner != null ? x.Owner.Name : null,
            ContactCount = x.Contacts.Count,
            CreatedAt = x.CreatedAt,
            UpdatedAt = x.UpdatedAt,
            CreatedBy = x.CreatedBy
        };

        protected override Expression<Func<Account, bool>> FindByExpression(string? filter)
        {
            return string.IsNullOrWhiteSpace(filter)
                ? x => true
                : x => x.Name.Contains(filter)
                    || (x.Industry != null && x.Industry.Contains(filter))
                    || (x.Website != null && x.Website.Contains(filter))
                    || (x.Phone != null && x.Phone.Contains(filter));
        }

        protected override IQueryable<Account> ApplyAdditionalFilters(IQueryable<Account> query)
        {
            var status = Request?.Query["status"].ToString();
            if (!string.IsNullOrWhiteSpace(status) && !string.Equals(status, "all", StringComparison.OrdinalIgnoreCase))
            {
                query = query.Where(x => x.Status == status);
            }

            var industry = Request?.Query["industry"].ToString();
            if (!string.IsNullOrWhiteSpace(industry))
            {
                query = query.Where(x => x.Industry != null && x.Industry.Contains(industry));
            }

            var ownerId = Request?.Query["ownerId"].ToString();
            if (Guid.TryParse(ownerId, out var ownerGuid))
            {
                query = query.Where(x => x.OwnerId == ownerGuid);
            }

            return query;
        }

        protected override IQueryable<Account> ApplySorting(IQueryable<Account> query, string? sortBy, string? sortDir)
        {
            bool desc = string.Equals(sortDir, "desc", StringComparison.OrdinalIgnoreCase);
            return (sortBy?.ToLowerInvariant()) switch
            {
                "name" => desc ? query.OrderByDescending(x => x.Name) : query.OrderBy(x => x.Name),
                "industry" => desc ? query.OrderByDescending(x => x.Industry) : query.OrderBy(x => x.Industry),
                "status" => desc ? query.OrderByDescending(x => x.Status) : query.OrderBy(x => x.Status),
                "createdat" => desc ? query.OrderByDescending(x => x.CreatedAt) : query.OrderBy(x => x.CreatedAt),
                _ => query.OrderBy(x => x.Name)
            };
        }

        [HttpGet("export")]
        [Authorize]
        public async Task<IActionResult> ExportCsv(string? filter = null, string? sortBy = null, string? sortDir = null, CancellationToken cancellationToken = default)
        {
            var query = ApplySorting(ApplyAdditionalFilters(Repository.FindByExpression(FindByExpression(filter))).AsNoTrackingSafe(), sortBy, sortDir);
            var rows = await query.Select(SelectExpression).ToListSafeAsync(cancellationToken);
            var bytes = CsvExportHelper.ToCsvBytes(
                rows,
                ("Name", r => r.Name),
                ("Status", r => r.Status),
                ("Industry", r => r.Industry),
                ("Website", r => r.Website),
                ("Phone", r => r.Phone),
                ("Address", r => r.Address),
                ("Owner", r => r.OwnerName),
                ("Contacts", r => r.ContactCount),
                ("CreatedAt", r => r.CreatedAt)
            );
            return File(bytes, "text/csv", $"accounts-{DateTime.UtcNow:yyyyMMdd}.csv");
        }
    }
}
