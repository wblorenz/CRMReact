using CRMReact.Domain.Base.Interfaces;
using System;
using System.ComponentModel.DataAnnotations;

namespace CRMReact.Domain.AuditLogs.Entities
{
    public class AuditLog : IEntity
    {
        public Guid Id { get; set; }
        [StringLength(80)]
        public required string EntityType { get; set; }
        public Guid EntityId { get; set; }
        [StringLength(30)]
        public required string Action { get; set; } // Created, Updated, Deleted
        [StringLength(100)]
        public required string FieldName { get; set; }
        [StringLength(1000)]
        public string? OldValue { get; set; }
        [StringLength(1000)]
        public string? NewValue { get; set; }
        [StringLength(150)]
        public string? ChangedBy { get; set; }
        public DateTime ChangedAt { get; set; }

        public DateTime CreatedAt { get; set; }
        public DateTime? UpdatedAt { get; set; }
        [StringLength(150)]
        public string? CreatedBy { get; set; }
    }
}
