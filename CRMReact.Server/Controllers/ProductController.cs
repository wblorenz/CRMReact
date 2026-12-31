using AutoMapper;
using CRMReact.Domain.Base.Interfaces;
using CRMReact.Domain.Products.Entities;
using CRMReact.DTOs.DTOs;
using CRMReact.Server.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Linq.Expressions;

namespace CRMReact.Server.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class ProductController : AppController<Product, ProductDTO>
    {
        public ProductController(IUnitOfWork unitOfWork, IMapper mapper)
            : base(unitOfWork, unitOfWork.Products, mapper)
        {
        }

        protected override Expression<Func<Product, ProductDTO>> SelectExpression => x => new ProductDTO
        {
            Id = x.Id.ToString(),
            Name = x.Name,
            Sku = x.Sku,
            Description = x.Description,
            UnitPrice = x.UnitPrice,
            Currency = x.Currency,
            BillingCycle = x.BillingCycle,
            IsActive = x.IsActive,
            CreatedAt = x.CreatedAt,
            UpdatedAt = x.UpdatedAt,
            CreatedBy = x.CreatedBy
        };

        protected override Expression<Func<Product, bool>> FindByExpression(string? filter)
        {
            return string.IsNullOrWhiteSpace(filter)
                ? x => true
                : x => x.Name.Contains(filter)
                    || (x.Sku != null && x.Sku.Contains(filter))
                    || (x.Description != null && x.Description.Contains(filter));
        }

        protected override IQueryable<Product> ApplyAdditionalFilters(IQueryable<Product> query)
        {
            var active = Request?.Query["isActive"].ToString();
            if (bool.TryParse(active, out var isActive))
            {
                query = query.Where(x => x.IsActive == isActive);
            }

            var cycle = Request?.Query["billingCycle"].ToString();
            if (!string.IsNullOrWhiteSpace(cycle) && !string.Equals(cycle, "all", StringComparison.OrdinalIgnoreCase))
            {
                query = query.Where(x => x.BillingCycle == cycle);
            }

            return query;
        }

        protected override IQueryable<Product> ApplySorting(IQueryable<Product> query, string? sortBy, string? sortDir)
        {
            bool desc = string.Equals(sortDir, "desc", StringComparison.OrdinalIgnoreCase);
            return (sortBy?.ToLowerInvariant()) switch
            {
                "name" => desc ? query.OrderByDescending(x => x.Name) : query.OrderBy(x => x.Name),
                "sku" => desc ? query.OrderByDescending(x => x.Sku) : query.OrderBy(x => x.Sku),
                "unitprice" => desc ? query.OrderByDescending(x => (double)x.UnitPrice) : query.OrderBy(x => (double)x.UnitPrice),
                "billingcycle" => desc ? query.OrderByDescending(x => x.BillingCycle) : query.OrderBy(x => x.BillingCycle),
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
                ("SKU", r => r.Sku),
                ("UnitPrice", r => r.UnitPrice),
                ("Currency", r => r.Currency),
                ("BillingCycle", r => r.BillingCycle),
                ("Active", r => r.IsActive ? "Yes" : "No"),
                ("Description", r => r.Description)
            );
            return File(bytes, "text/csv", $"products-{DateTime.UtcNow:yyyyMMdd}.csv");
        }
    }
}
