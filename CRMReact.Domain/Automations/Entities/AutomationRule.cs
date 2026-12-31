using CRMReact.Domain.Base.Interfaces;
using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;

namespace CRMReact.Domain.Automations.Entities
{
    public class AutomationRule : IEntity, IValidatableObject
    {
        public Guid Id { get; set; }
        [StringLength(150)]
        public required string Name { get; set; }
        [StringLength(500)]
        public string? Description { get; set; }
        public bool IsActive { get; set; } = true;
        [StringLength(60)]
        public required string TriggerType { get; set; } // DealWon, TicketUrgentCreated, AccountCreated
        [StringLength(60)]
        public required string ActionType { get; set; } // SetAccountCustomer, CreateFollowUpTask, SetTicketSla24h, SendNotification
        [StringLength(2000)]
        public string? ActionConfigJson { get; set; }

        public DateTime CreatedAt { get; set; }
        public DateTime? UpdatedAt { get; set; }
        [StringLength(150)]
        public string? CreatedBy { get; set; }

        public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
        {
            if (string.IsNullOrWhiteSpace(Name))
                yield return new ValidationResult("Rule name is required");
            if (string.IsNullOrWhiteSpace(TriggerType))
                yield return new ValidationResult("TriggerType is required");
            if (string.IsNullOrWhiteSpace(ActionType))
                yield return new ValidationResult("ActionType is required");
        }
    }
}
