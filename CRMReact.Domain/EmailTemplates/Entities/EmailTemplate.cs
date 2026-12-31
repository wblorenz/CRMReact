using CRMReact.Domain.Base.Interfaces;
using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;

namespace CRMReact.Domain.EmailTemplates.Entities
{
    public class EmailTemplate : IEntity, IValidatableObject
    {
        public Guid Id { get; set; }
        [StringLength(150)]
        public required string Name { get; set; }
        [StringLength(60)]
        public string Category { get; set; } = "General";
        [StringLength(250)]
        public required string Subject { get; set; }
        [StringLength(8000)]
        public required string Body { get; set; }

        public DateTime CreatedAt { get; set; }
        public DateTime? UpdatedAt { get; set; }
        [StringLength(150)]
        public string? CreatedBy { get; set; }

        public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
        {
            if (string.IsNullOrWhiteSpace(Name))
                yield return new ValidationResult("Template name is required");
            if (string.IsNullOrWhiteSpace(Subject))
                yield return new ValidationResult("Subject is required");
            if (string.IsNullOrWhiteSpace(Body))
                yield return new ValidationResult("Body is required");
        }
    }
}
