using CRMReact.Domain.Base.Interfaces;
using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;

namespace CRMReact.Domain.Products.Entities
{
    public class Product : IEntity, IValidatableObject
    {
        public Guid Id { get; set; }
        [StringLength(150)]
        public required string Name { get; set; }
        [StringLength(60)]
        public string? Sku { get; set; }
        [StringLength(1000)]
        public string? Description { get; set; }
        public decimal UnitPrice { get; set; }
        [StringLength(10)]
        public string Currency { get; set; } = "USD";
        [StringLength(30)]
        public string BillingCycle { get; set; } = "OneTime"; // OneTime, Monthly, Annual
        public bool IsActive { get; set; } = true;

        public DateTime CreatedAt { get; set; }
        public DateTime? UpdatedAt { get; set; }
        [StringLength(150)]
        public string? CreatedBy { get; set; }

        public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
        {
            if (string.IsNullOrWhiteSpace(Name))
                yield return new ValidationResult("Product name is required");
            if (UnitPrice < 0)
                yield return new ValidationResult("Unit price must be >= 0");
        }
    }
}
