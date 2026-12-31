using CRMReact.Domain.Base.Interfaces;
using CRMReact.Domain.Users.Entities;
using System;
using System.ComponentModel.DataAnnotations;

namespace CRMReact.Domain.Notifications.Entities
{
    public class Notification : IEntity
    {
        public Guid Id { get; set; }
        public Guid UserId { get; set; }
        public User? User { get; set; }
        [StringLength(200)]
        public required string Title { get; set; }
        [StringLength(1000)]
        public required string Message { get; set; }
        [StringLength(40)]
        public string Type { get; set; } = "Info"; // Info, Ticket, Mention, Deal, Automation
        [StringLength(300)]
        public string? Link { get; set; }
        public bool IsRead { get; set; }

        public DateTime CreatedAt { get; set; }
        public DateTime? UpdatedAt { get; set; }
        [StringLength(150)]
        public string? CreatedBy { get; set; }
    }
}
