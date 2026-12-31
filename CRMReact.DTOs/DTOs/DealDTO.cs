using CRMReact.DTOs.Interfaces;
using System;

namespace CRMReact.DTOs.DTOs
{
    public record DealDTO : IDTO
    {
        public string? Id { get; set; }
        public required string Title { get; set; }
        public string Stage { get; set; } = "Lead";
        public decimal Value { get; set; }
        public string Currency { get; set; } = "USD";
        public int Probability { get; set; } = 20;
        public DateTime? ExpectedCloseDate { get; set; }
        public string? AccountId { get; set; }
        public string? AccountName { get; set; }
        public string? ContactId { get; set; }
        public string? ContactName { get; set; }
        public string? OwnerId { get; set; }
        public string? OwnerName { get; set; }
        public string? Notes { get; set; }
        public DateTime? CreatedAt { get; set; }
        public DateTime? UpdatedAt { get; set; }
        public string? CreatedBy { get; set; }
    }
}
