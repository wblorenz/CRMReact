using CRMReact.DTOs.Interfaces;
using System;

namespace CRMReact.DTOs.DTOs
{
    public record TicketDTO : IDTO
    {
        public string? Id { get; set; }
        public required string Title { get; set; }
        public string? ContactId { get; set; }
        public string? Contact { get; set; }
        public string? AccountId { get; set; }
        public string? Account { get; set; }
        public required string Description { get; set; }
        public string? Solution { get; set; }
        public DateTime? Date { get; set; }

        public string Status { get; set; } = "Open";
        public string Priority { get; set; } = "Medium";
        public string? Category { get; set; }
        public string? Tags { get; set; }
        public DateTime? DueDate { get; set; }
        public string? AssignedToUserId { get; set; }
        public string? AssignedToUserName { get; set; }
        public int CommentCount { get; set; }

        public DateTime? CreatedAt { get; set; }
        public DateTime? UpdatedAt { get; set; }
        public string? CreatedBy { get; set; }
    }
}
