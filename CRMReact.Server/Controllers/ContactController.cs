using AutoMapper;
using CRMReact.Domain.Base.Interfaces;
using CRMReact.Domain.Contacts.Entities;
using CRMReact.DTOs;
using CRMReact.Server.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Linq.Expressions;

namespace CRMReact.Server.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class ContactController : AppController<Contact, ContactDTO>
    {
        public ContactController(IUnitOfWork unitOfWork, IMapper mapper) : base(unitOfWork, unitOfWork.Contacts, mapper)
        {
            this.UnitOfWork = unitOfWork;
        }

        protected override Expression<Func<Contact, ContactDTO>> SelectExpression => (x) => new ContactDTO()
        {
            Id = x.Id.ToString(),
            Name = x.Name,
            Email = x.Email,
            Telephone = x.Telephone,
            JobTitle = x.JobTitle,
            Role = x.Role,
            Tags = x.Tags,
            Notes = x.Notes,
            Account = x.Account != null ? x.Account.Name : "",
            AccountId = x.AccountId.HasValue ? x.AccountId.ToString() : null,
            CreatedAt = x.CreatedAt,
            UpdatedAt = x.UpdatedAt,
            CreatedBy = x.CreatedBy
        };

        protected override Expression<Func<Contact, bool>> FindByExpression(string? filter)
        {
            return string.IsNullOrWhiteSpace(filter)
                ? x => true
                : x => x.Name.Contains(filter)
                    || (x.Email != null && x.Email.Contains(filter))
                    || (x.Telephone != null && x.Telephone.Contains(filter))
                    || (x.JobTitle != null && x.JobTitle.Contains(filter))
                    || (x.Tags != null && x.Tags.Contains(filter));
        }

        protected override IQueryable<Contact> ApplyAdditionalFilters(IQueryable<Contact> query)
        {
            var accountId = Request?.Query["accountId"].ToString();
            if (Guid.TryParse(accountId, out var accGuid))
            {
                query = query.Where(x => x.AccountId == accGuid);
            }

            var role = Request?.Query["role"].ToString();
            if (!string.IsNullOrWhiteSpace(role) && !string.Equals(role, "all", StringComparison.OrdinalIgnoreCase))
            {
                query = query.Where(x => x.Role == role);
            }

            return query;
        }

        protected override IQueryable<Contact> ApplySorting(IQueryable<Contact> query, string? sortBy, string? sortDir)
        {
            bool desc = string.Equals(sortDir, "desc", StringComparison.OrdinalIgnoreCase);
            return (sortBy?.ToLowerInvariant()) switch
            {
                "name" => desc ? query.OrderByDescending(x => x.Name) : query.OrderBy(x => x.Name),
                "email" => desc ? query.OrderByDescending(x => x.Email) : query.OrderBy(x => x.Email),
                "jobtitle" => desc ? query.OrderByDescending(x => x.JobTitle) : query.OrderBy(x => x.JobTitle),
                "role" => desc ? query.OrderByDescending(x => x.Role) : query.OrderBy(x => x.Role),
                "account" => desc ? query.OrderByDescending(x => x.Account != null ? x.Account.Name : "") : query.OrderBy(x => x.Account != null ? x.Account.Name : ""),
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
                ("JobTitle", r => r.JobTitle),
                ("Role", r => r.Role),
                ("Email", r => r.Email),
                ("Telephone", r => r.Telephone),
                ("Account", r => r.Account),
                ("Tags", r => r.Tags),
                ("CreatedAt", r => r.CreatedAt)
            );
            return File(bytes, "text/csv", $"contacts-{DateTime.UtcNow:yyyyMMdd}.csv");
        }
    }
}
