using CRMReact.Domain.Accounts.Entities;
using CRMReact.Domain.Base.Interfaces;
using CRMReact.Domain.Contacts.Entities;
using CRMReact.Domain.Users.Entities;
using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;

namespace CRMReact.Domain.Deals.Entities
{
    public class Deal : IEntity, IValidatableObject
    {
        public Guid Id { get; set; }
        [StringLength(200)]
        public required string Title { get; set; }
        [StringLength(30)]
        public string Stage { get; set; } = "Lead";
        public decimal Value { get; set; }
        [StringLength(10)]
        public string Currency { get; set; } = "USD";
        [Range(0, 100)]
        public int Probability { get; set; } = 20;
        public DateTime? ExpectedCloseDate { get; set; }
        public Guid? AccountId { get; set; }
        public Account? Account { get; set; }
        public Guid? ContactId { get; set; }
        public Contact? Contact { get; set; }
        public Guid? OwnerId { get; set; }
        public User? Owner { get; set; }
        [StringLength(2000)]
        public string? Notes { get; set; }
        public ICollection<DealLineItem> LineItems { get; set; } = new List<DealLineItem>();

        public DateTime CreatedAt { get; set; }
        public DateTime? UpdatedAt { get; set; }
        [StringLength(150)]
        public string? CreatedBy { get; set; }

        public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
        {
            if (string.IsNullOrWhiteSpace(Title))
            {
                yield return new ValidationResult("Title is required");
            }
            if (Value < 0)
            {
                yield return new ValidationResult("Value must be greater than or equal to 0");
            }
            if (Probability < 0 || Probability > 100)
            {
                yield return new ValidationResult("Probability must be between 0 and 100");
            }
        }
    }
}
