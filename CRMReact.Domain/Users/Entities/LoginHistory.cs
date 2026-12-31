using CRMReact.Domain.Base.Interfaces;
using CRMReact.Domain.Users.Entities;
using System;
using System.ComponentModel.DataAnnotations;

namespace CRMReact.Domain.Users.Entities
{
    public class LoginHistory : IEntity
    {
        public Guid Id { get; set; }
        public Guid? UserId { get; set; }
        public User? User { get; set; }
        [StringLength(150)]
        public required string Username { get; set; }
        [StringLength(100)]
        public string? IpAddress { get; set; }
        [StringLength(400)]
        public string? UserAgent { get; set; }
        [StringLength(40)]
        public string AuthMethod { get; set; } = "Password"; // Password, Password+TOTP, Password+RecoveryCode
        public bool Succeeded { get; set; }

        public DateTime CreatedAt { get; set; }
        public DateTime? UpdatedAt { get; set; }
        [StringLength(150)]
        public string? CreatedBy { get; set; }
    }
}
