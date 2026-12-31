using CRMReact.Domain.Accounts.Entities;
using CRMReact.Domain.Base.Interfaces;
using CRMReact.Domain.Contacts.Entities;
using CRMReact.Domain.Deals.Entities;
using CRMReact.Domain.Tickets.Entities;
using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;

namespace CRMReact.Domain.Attachments.Entities
{
    public class Attachment : IEntity, IValidatableObject
    {
        public Guid Id { get; set; }
        [StringLength(260)]
        public required string FileName { get; set; }
        [StringLength(150)]
        public required string ContentType { get; set; }
        public long SizeBytes { get; set; }
        [StringLength(260)]
        public required string StoredFileName { get; set; }

        public Guid? AccountId { get; set; }
        public Account? Account { get; set; }
        public Guid? ContactId { get; set; }
        public Contact? Contact { get; set; }
        public Guid? DealId { get; set; }
        public Deal? Deal { get; set; }
        public Guid? TicketId { get; set; }
        public Ticket? Ticket { get; set; }

        public DateTime CreatedAt { get; set; }
        public DateTime? UpdatedAt { get; set; }
        [StringLength(150)]
        public string? CreatedBy { get; set; }

        public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
        {
            if (string.IsNullOrWhiteSpace(FileName))
                yield return new ValidationResult("FileName is required");
            if (SizeBytes < 0)
                yield return new ValidationResult("SizeBytes must be non-negative");
        }
    }
}
