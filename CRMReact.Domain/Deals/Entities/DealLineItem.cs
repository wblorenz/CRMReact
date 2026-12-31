using CRMReact.Domain.Base.Interfaces;
using CRMReact.Domain.Products.Entities;
using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;

namespace CRMReact.Domain.Deals.Entities
{
    public class DealLineItem : IEntity, IValidatableObject
    {
        public Guid Id { get; set; }
        public Guid DealId { get; set; }
        public Deal? Deal { get; set; }
        public Guid? ProductId { get; set; }
        public Product? Product { get; set; }
        [StringLength(250)]
        public required string Description { get; set; }
        public decimal Quantity { get; set; } = 1;
        public decimal UnitPrice { get; set; }
        [Range(0, 100)]
        public decimal DiscountPercent { get; set; }
        public decimal LineTotal { get; set; }

        public DateTime CreatedAt { get; set; }
        public DateTime? UpdatedAt { get; set; }
        [StringLength(150)]
        public string? CreatedBy { get; set; }

        public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
        {
            if (string.IsNullOrWhiteSpace(Description))
                yield return new ValidationResult("Description is required");
            if (Quantity <= 0)
                yield return new ValidationResult("Quantity must be greater than 0");
            if (UnitPrice < 0)
                yield return new ValidationResult("UnitPrice must be >= 0");
            if (DiscountPercent < 0 || DiscountPercent > 100)
                yield return new ValidationResult("DiscountPercent must be between 0 and 100");
        }
    }
}
