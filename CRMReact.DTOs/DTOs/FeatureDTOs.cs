using CRMReact.DTOs.Interfaces;
using System;

namespace CRMReact.DTOs.DTOs
{
    public record ProductDTO : IDTO
    {
        public string? Id { get; set; }
        public required string Name { get; set; }
        public string? Sku { get; set; }
        public string? Description { get; set; }
        public decimal UnitPrice { get; set; }
        public string Currency { get; set; } = "USD";
        public string BillingCycle { get; set; } = "OneTime";
        public bool IsActive { get; set; } = true;
        public DateTime? CreatedAt { get; set; }
        public DateTime? UpdatedAt { get; set; }
        public string? CreatedBy { get; set; }
    }

    public record DealLineItemDTO : IDTO
    {
        public string? Id { get; set; }
        public string? DealId { get; set; }
        public string? ProductId { get; set; }
        public string? ProductName { get; set; }
        public string? ProductSku { get; set; }
        public required string Description { get; set; }
        public decimal Quantity { get; set; } = 1;
        public decimal UnitPrice { get; set; }
        public decimal DiscountPercent { get; set; }
        public decimal LineTotal { get; set; }
        public DateTime? CreatedAt { get; set; }
    }

    public record EmailTemplateDTO : IDTO
    {
        public string? Id { get; set; }
        public required string Name { get; set; }
        public string Category { get; set; } = "General";
        public required string Subject { get; set; }
        public required string Body { get; set; }
        public DateTime? CreatedAt { get; set; }
        public DateTime? UpdatedAt { get; set; }
        public string? CreatedBy { get; set; }
    }

    public record AutomationRuleDTO : IDTO
    {
        public string? Id { get; set; }
        public required string Name { get; set; }
        public string? Description { get; set; }
        public bool IsActive { get; set; } = true;
        public required string TriggerType { get; set; }
        public required string ActionType { get; set; }
        public string? ActionConfigJson { get; set; }
        public DateTime? CreatedAt { get; set; }
        public DateTime? UpdatedAt { get; set; }
        public string? CreatedBy { get; set; }
    }

    public record AttachmentDTO : IDTO
    {
        public string? Id { get; set; }
        public required string FileName { get; set; }
        public required string ContentType { get; set; }
        public long SizeBytes { get; set; }
        public string? AccountId { get; set; }
        public string? ContactId { get; set; }
        public string? DealId { get; set; }
        public string? TicketId { get; set; }
        public DateTime? CreatedAt { get; set; }
        public string? CreatedBy { get; set; }
    }

    public record AuditLogDTO : IDTO
    {
        public string? Id { get; set; }
        public required string EntityType { get; set; }
        public string? EntityId { get; set; }
        public required string Action { get; set; }
        public required string FieldName { get; set; }
        public string? OldValue { get; set; }
        public string? NewValue { get; set; }
        public string? ChangedBy { get; set; }
        public DateTime ChangedAt { get; set; }
    }

    public record NotificationDTO : IDTO
    {
        public string? Id { get; set; }
        public string? UserId { get; set; }
        public required string Title { get; set; }
        public required string Message { get; set; }
        public string Type { get; set; } = "Info";
        public string? Link { get; set; }
        public bool IsRead { get; set; }
        public DateTime CreatedAt { get; set; }
    }

    public record LoginHistoryDTO : IDTO
    {
        public string? Id { get; set; }
        public string? UserId { get; set; }
        public required string Username { get; set; }
        public string? IpAddress { get; set; }
        public string? UserAgent { get; set; }
        public string AuthMethod { get; set; } = "Password";
        public bool Succeeded { get; set; }
        public DateTime CreatedAt { get; set; }
    }
}
