using CRMReact.Domain.Base.Interfaces;
using CRMReact.Domain.Contacts.Entities;
using CRMReact.Domain.Users.Entities;
using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;

namespace CRMReact.Domain.Accounts.Entities
{
    public class Account : IEntity, IValidatableObject
    {
        public Guid Id { get; set; }
        [StringLength(100)]
        public required string Name { get; set; }
        [StringLength(100)]
        public string? Industry { get; set; }
        [StringLength(250)]
        public string? Website { get; set; }
        [StringLength(30)]
        public string? Phone { get; set; }
        [StringLength(300)]
        public string? Address { get; set; }
        [StringLength(30)]
        public string Status { get; set; } = "Prospect";
        [StringLength(2000)]
        public string? Notes { get; set; }
        public Guid? OwnerId { get; set; }
        public User? Owner { get; set; }
        public ICollection<Contact> Contacts { get; set; } = new List<Contact>();

        public DateTime CreatedAt { get; set; }
        public DateTime? UpdatedAt { get; set; }
        [StringLength(150)]
        public string? CreatedBy { get; set; }

        public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
        {
            if (string.IsNullOrWhiteSpace(Name))
            {
                yield return new ValidationResult("Name is required");
            }
        }
    }
}
