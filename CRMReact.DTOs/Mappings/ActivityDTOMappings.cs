using AutoMapper;
using CRMReact.Domain.Activities.Entities;
using CRMReact.DTOs.DTOs;
using System;

namespace CRMReact.DTOs.Mappings
{
    public class ActivityDTOMappings : Profile
    {
        public ActivityDTOMappings()
        {
            CreateMap<ActivityDTO, Activity>()
                .ForMember(x => x.Id, y => y.Ignore())
                .ForMember(x => x.AccountId, y => y.Ignore())
                .ForMember(x => x.Account, y => y.Ignore())
                .ForMember(x => x.ContactId, y => y.Ignore())
                .ForMember(x => x.Contact, y => y.Ignore())
                .ForMember(x => x.TicketId, y => y.Ignore())
                .ForMember(x => x.Ticket, y => y.Ignore())
                .ForMember(x => x.DealId, y => y.Ignore())
                .ForMember(x => x.Deal, y => y.Ignore())
                .ForMember(x => x.OwnerId, y => y.Ignore())
                .ForMember(x => x.Owner, y => y.Ignore())
                .ForMember(x => x.CreatedAt, y => y.Ignore())
                .ForMember(x => x.UpdatedAt, y => y.Ignore())
                .ForMember(x => x.CreatedBy, y => y.Ignore())
                .AfterMap((dto, entity) =>
                {
                    entity.Type = string.IsNullOrWhiteSpace(dto.Type) ? "Note" : dto.Type;
                    entity.AccountId = Guid.TryParse(dto.AccountId, out var accGuid) ? accGuid : null;
                    entity.ContactId = Guid.TryParse(dto.ContactId, out var conGuid) ? conGuid : null;
                    entity.TicketId = Guid.TryParse(dto.TicketId, out var ticGuid) ? ticGuid : null;
                    entity.DealId = Guid.TryParse(dto.DealId, out var dealGuid) ? dealGuid : null;
                    entity.OwnerId = Guid.TryParse(dto.OwnerId, out var ownGuid) ? ownGuid : null;

                    if (entity.IsCompleted && !entity.CompletedAt.HasValue)
                    {
                        entity.CompletedAt = DateTime.UtcNow;
                    }
                    else if (!entity.IsCompleted)
                    {
                        entity.CompletedAt = null;
                    }
                });

            CreateMap<Activity, ActivityDTO>()
                .ForMember(x => x.AccountName, y => y.MapFrom(s => s.Account != null ? s.Account.Name : null))
                .ForMember(x => x.ContactName, y => y.MapFrom(s => s.Contact != null ? s.Contact.Name : null))
                .ForMember(x => x.TicketTitle, y => y.MapFrom(s => s.Ticket != null ? s.Ticket.Title : null))
                .ForMember(x => x.DealTitle, y => y.MapFrom(s => s.Deal != null ? s.Deal.Title : null))
                .ForMember(x => x.OwnerName, y => y.MapFrom(s => s.Owner != null ? s.Owner.Name : null));
        }
    }
}
