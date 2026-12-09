using CRMReact.Domain.Accounts.Entities;
using CRMReact.Domain.Base.Interfaces;
using CRMReact.Domain.Contacts.Entities;
using CRMReact.Domain.Deals.Entities;
using CRMReact.Domain.Tickets.Entities;
using CRMReact.Domain.Users.Entities;
using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;

namespace CRMReact.Domain.Activities.Entities
{
    public class Activity : IEntity, IValidatableObject
    {
        public Guid Id { get; set; }
        [StringLength(30)]
        public string Type { get; set; } = "Note"; // Call, Email, Meeting, Note, Task
        [StringLength(200)]
        public required string Subject { get; set; }
        [StringLength(4000)]
        public string? Description { get; set; }
        public DateTime? DueDate { get; set; }
        public DateTime? CompletedAt { get; set; }
        public bool IsCompleted { get; set; }

        public Guid? AccountId { get; set; }
        public Account? Account { get; set; }
        public Guid? ContactId { get; set; }
        public Contact? Contact { get; set; }
        public Guid? TicketId { get; set; }
        public Ticket? Ticket { get; set; }
        public Guid? DealId { get; set; }
        public Deal? Deal { get; set; }
        public Guid? OwnerId { get; set; }
        public User? Owner { get; set; }

        public DateTime CreatedAt { get; set; }
        public DateTime? UpdatedAt { get; set; }
        [StringLength(150)]
        public string? CreatedBy { get; set; }

        public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
        {
            if (string.IsNullOrWhiteSpace(Subject))
            {
                yield return new ValidationResult("Subject is required");
            }
        }
    }
}
