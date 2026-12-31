using AutoMapper;
using CRMReact.Domain.Attachments.Entities;
using CRMReact.Domain.AuditLogs.Entities;
using CRMReact.Domain.Automations.Entities;
using CRMReact.Domain.Deals.Entities;
using CRMReact.Domain.EmailTemplates.Entities;
using CRMReact.Domain.Notifications.Entities;
using CRMReact.Domain.Products.Entities;
using CRMReact.Domain.Users.Entities;
using CRMReact.DTOs.DTOs;
using System;

namespace CRMReact.DTOs.Mappings
{
    public class FeatureDTOMappings : Profile
    {
        public FeatureDTOMappings()
        {
            CreateMap<ProductDTO, Product>()
                .ForMember(x => x.Id, y => y.Ignore())
                .ForMember(x => x.CreatedAt, y => y.Ignore())
                .ForMember(x => x.UpdatedAt, y => y.Ignore())
                .ForMember(x => x.CreatedBy, y => y.Ignore())
                .AfterMap((dto, entity) =>
                {
                    entity.Currency = string.IsNullOrWhiteSpace(dto.Currency) ? "USD" : dto.Currency.ToUpperInvariant();
                    entity.BillingCycle = string.IsNullOrWhiteSpace(dto.BillingCycle) ? "OneTime" : dto.BillingCycle;
                });
            CreateMap<Product, ProductDTO>();

            CreateMap<DealLineItemDTO, DealLineItem>()
                .ForMember(x => x.Id, y => y.Ignore())
                .ForMember(x => x.DealId, y => y.Ignore())
                .ForMember(x => x.Deal, y => y.Ignore())
                .ForMember(x => x.ProductId, y => y.Ignore())
                .ForMember(x => x.Product, y => y.Ignore())
                .ForMember(x => x.CreatedAt, y => y.Ignore())
                .ForMember(x => x.UpdatedAt, y => y.Ignore())
                .ForMember(x => x.CreatedBy, y => y.Ignore())
                .AfterMap((dto, entity) =>
                {
                    entity.ProductId = Guid.TryParse(dto.ProductId, out var pid) ? pid : null;
                    var subtotal = dto.Quantity * dto.UnitPrice;
                    var discount = subtotal * (Math.Clamp(dto.DiscountPercent, 0, 100) / 100m);
                    entity.LineTotal = Math.Round(subtotal - discount, 2);
                });
            CreateMap<DealLineItem, DealLineItemDTO>()
                .ForMember(x => x.ProductName, y => y.MapFrom(s => s.Product != null ? s.Product.Name : null))
                .ForMember(x => x.ProductSku, y => y.MapFrom(s => s.Product != null ? s.Product.Sku : null));

            CreateMap<EmailTemplateDTO, EmailTemplate>()
                .ForMember(x => x.Id, y => y.Ignore())
                .ForMember(x => x.CreatedAt, y => y.Ignore())
                .ForMember(x => x.UpdatedAt, y => y.Ignore())
                .ForMember(x => x.CreatedBy, y => y.Ignore())
                .AfterMap((dto, entity) =>
                {
                    entity.Category = string.IsNullOrWhiteSpace(dto.Category) ? "General" : dto.Category;
                });
            CreateMap<EmailTemplate, EmailTemplateDTO>();

            CreateMap<AutomationRuleDTO, AutomationRule>()
                .ForMember(x => x.Id, y => y.Ignore())
                .ForMember(x => x.CreatedAt, y => y.Ignore())
                .ForMember(x => x.UpdatedAt, y => y.Ignore())
                .ForMember(x => x.CreatedBy, y => y.Ignore());
            CreateMap<AutomationRule, AutomationRuleDTO>();

            CreateMap<Attachment, AttachmentDTO>();
            CreateMap<AuditLog, AuditLogDTO>();
            CreateMap<Notification, NotificationDTO>();
            CreateMap<LoginHistory, LoginHistoryDTO>();
        }
    }
}
