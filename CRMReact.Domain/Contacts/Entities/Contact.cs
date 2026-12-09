using CRMReact.Domain.Accounts.Entities;
using CRMReact.Domain.Base.Interfaces;
using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;

namespace CRMReact.Domain.Contacts.Entities
{
    public class Contact : IEntity, IValidatableObject
    {
        public Guid Id { get; set; }
        [StringLength(150)]
        public required string Name { get; set; }
        [StringLength(200)]
        [EmailAddress()]
        public string? Email { get; set; }
        [StringLength(30)]
        public string? Telephone { get; set; }
        [StringLength(100)]
        public string? JobTitle { get; set; }
        [StringLength(60)]
        public string? Role { get; set; }
        [StringLength(300)]
        public string? Tags { get; set; }
        [StringLength(2000)]
        public string? Notes { get; set; }
        public Account? Account { get; set; }
        public Guid? AccountId { get; set; }

        public DateTime CreatedAt { get; set; }
        public DateTime? UpdatedAt { get; set; }
        [StringLength(150)]
        public string? CreatedBy { get; set; }

        public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
        {
            if (string.IsNullOrEmpty(Name))
            {
                yield return new ValidationResult("Name is required");
            }
        }
    }
}
