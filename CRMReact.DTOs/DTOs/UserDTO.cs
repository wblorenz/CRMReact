using CRMReact.DTOs.Interfaces;
using System;

namespace CRMReact.DTOs.DTOs
{
    public record UserDTO : IDTO
    {
        public string? Id { get; set; }
        public required string Name { get; set; }
        public string? Email { get; set; }
        public string? Password { get; set; }
        public string Role { get; set; } = "User";
        public bool IsActive { get; set; } = true;
        public bool TwoFactorEnabled { get; set; }
        public DateTime? CreatedAt { get; set; }
        public DateTime? UpdatedAt { get; set; }
        public string? CreatedBy { get; set; }
    }
}
