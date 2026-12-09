using CRMReact.DTOs.Interfaces;
using System;

namespace CRMReact.DTOs.DTOs
{
    public record ActivityDTO : IDTO
    {
        public string? Id { get; set; }
        public string Type { get; set; } = "Note";
        public required string Subject { get; set; }
        public string? Description { get; set; }
        public DateTime? DueDate { get; set; }
        public DateTime? CompletedAt { get; set; }
        public bool IsCompleted { get; set; }

        public string? AccountId { get; set; }
        public string? AccountName { get; set; }
        public string? ContactId { get; set; }
        public string? ContactName { get; set; }
        public string? TicketId { get; set; }
        public string? TicketTitle { get; set; }
        public string? DealId { get; set; }
        public string? DealTitle { get; set; }
        public string? OwnerId { get; set; }
        public string? OwnerName { get; set; }

        public DateTime? CreatedAt { get; set; }
        public DateTime? UpdatedAt { get; set; }
        public string? CreatedBy { get; set; }
    }
}
