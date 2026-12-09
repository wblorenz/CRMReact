using CRMReact.Domain.Base.Interfaces;
using CRMReact.Domain.Users.Entities;
using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;

namespace CRMReact.Domain.Tickets.Entities
{
    public class TicketComment : IEntity, IValidatableObject
    {
        public Guid Id { get; set; }
        public Guid TicketId { get; set; }
        public Ticket? Ticket { get; set; }
        public Guid? AuthorUserId { get; set; }
        public User? AuthorUser { get; set; }
        [StringLength(150)]
        public string? AuthorName { get; set; }
        [StringLength(4000)]
        public required string Content { get; set; }
        public bool IsInternal { get; set; }

        public DateTime CreatedAt { get; set; }
        public DateTime? UpdatedAt { get; set; }
        [StringLength(150)]
        public string? CreatedBy { get; set; }

        public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
        {
            if (string.IsNullOrWhiteSpace(Content))
            {
                yield return new ValidationResult("Comment content is required");
            }
            if (TicketId == Guid.Empty)
            {
                yield return new ValidationResult("TicketId is required");
            }
        }
    }
}
