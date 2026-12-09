using CRMReact.Domain.Base.Interfaces;
using CRMReact.Domain.Contacts.Entities;
using CRMReact.Domain.Users.Entities;
using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;

namespace CRMReact.Domain.Tickets.Entities
{
    public class Ticket : IEntity, IValidatableObject
    {
        public Guid Id { get; set; }
        [StringLength(200)]
        public required string Title { get; set; }
        public Guid? ContactId { get; set; }
        public Contact? Contact { get; set; }
        public required string Description { get; set; }
        public string? Solution { get; set; }
        public DateTime? Date { get; set; }

        [StringLength(30)]
        public string Status { get; set; } = "Open";
        [StringLength(20)]
        public string Priority { get; set; } = "Medium";
        [StringLength(80)]
        public string? Category { get; set; }
        [StringLength(300)]
        public string? Tags { get; set; }
        public DateTime? DueDate { get; set; }
        public Guid? AssignedToUserId { get; set; }
        public User? AssignedToUser { get; set; }
        public ICollection<TicketComment> Comments { get; set; } = new List<TicketComment>();

        public DateTime CreatedAt { get; set; }
        public DateTime? UpdatedAt { get; set; }
        [StringLength(150)]
        public string? CreatedBy { get; set; }

        public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
        {
            if (string.IsNullOrEmpty(Title))
            {
                yield return new ValidationResult("Title is Required");
            }
            if (string.IsNullOrEmpty(Description))
            {
                yield return new ValidationResult("Description is Required");
            }
            if (!Date.HasValue)
            {
                yield return new ValidationResult("Date is Required");
            }
        }
    }
}
