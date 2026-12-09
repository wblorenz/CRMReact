using CRMReact.DTOs.Interfaces;
using System;

namespace CRMReact.DTOs
{
    public record ContactDTO : IDTO
    {
        public string? Id { get; set; }
        public required string Name { get; set; }
        public string? Email { get; set; }
        public string? Telephone { get; set; }
        public string? JobTitle { get; set; }
        public string? Role { get; set; }
        public string? Tags { get; set; }
        public string? Notes { get; set; }
        public string? Account { get; set; }
        public string? AccountId { get; set; }
        public DateTime? CreatedAt { get; set; }
        public DateTime? UpdatedAt { get; set; }
        public string? CreatedBy { get; set; }
    }
}
