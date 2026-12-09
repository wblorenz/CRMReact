using CRMReact.DTOs.Interfaces;
using System;

namespace CRMReact.DTOs
{
    public record AccountDTO : IDTO
    {
        public string? Id { get; set; } = string.Empty;
        public string Name { get; set; } = string.Empty;
        public string? Industry { get; set; }
        public string? Website { get; set; }
        public string? Phone { get; set; }
        public string? Address { get; set; }
        public string Status { get; set; } = "Prospect";
        public string? Notes { get; set; }
        public string? OwnerId { get; set; }
        public string? OwnerName { get; set; }
        public int ContactCount { get; set; }
        public DateTime? CreatedAt { get; set; }
        public DateTime? UpdatedAt { get; set; }
        public string? CreatedBy { get; set; }
    }
}
