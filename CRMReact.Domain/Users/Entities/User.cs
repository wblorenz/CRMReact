using CRMReact.Domain.Base.Interfaces;
using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;

namespace CRMReact.Domain.Users.Entities
{
    public class User : IEntity, IValidatableObject
    {
        public Guid Id { get; set; }
        [StringLength(150)]
        public required string Name { get; set; }
        [StringLength(200)]
        [EmailAddress()]
        public string? Email { get; set; }
        [StringLength(300)]
        public string? Password { get; set; }
        [StringLength(30)]
        public string Role { get; set; } = "User";
        public bool IsActive { get; set; } = true;

        public bool TwoFactorEnabled { get; set; }
        [StringLength(500)]
        public string? TwoFactorSecret { get; set; }
        [StringLength(2000)]
        public string? TwoFactorRecoveryCodes { get; set; }
        public long? LastTotpTimeStep { get; set; }

        public DateTime CreatedAt { get; set; }
        public DateTime? UpdatedAt { get; set; }
        [StringLength(150)]
        public string? CreatedBy { get; set; }

        public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
        {
            if (string.IsNullOrEmpty(Name))
            {
                yield return new ValidationResult($"{nameof(Name)} is required");
            }
            if (string.IsNullOrEmpty(Password))
            {
                yield return new ValidationResult($"{nameof(Password)} is required");
            }
        }
    }
}
