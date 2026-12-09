using CRMReact.DTOs.Interfaces;
using System;

namespace CRMReact.DTOs.DTOs
{
    public record TicketCommentDTO : IDTO
    {
        public string? Id { get; set; }
        public string? TicketId { get; set; }
        public string? AuthorUserId { get; set; }
        public string? AuthorName { get; set; }
        public required string Content { get; set; }
        public bool IsInternal { get; set; }
        public DateTime? CreatedAt { get; set; }
        public DateTime? UpdatedAt { get; set; }
        public string? CreatedBy { get; set; }
    }
}
