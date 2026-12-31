using AutoMapper;
using CRMReact.Domain.Deals.Entities;
using CRMReact.DTOs.DTOs;
using System;

namespace CRMReact.DTOs.Mappings
{
    public class DealDTOMappings : Profile
    {
        public DealDTOMappings()
        {
            CreateMap<DealDTO, Deal>()
                .ForMember(x => x.Id, y => y.Ignore())
                .ForMember(x => x.AccountId, y => y.Ignore())
                .ForMember(x => x.Account, y => y.Ignore())
                .ForMember(x => x.ContactId, y => y.Ignore())
                .ForMember(x => x.Contact, y => y.Ignore())
                .ForMember(x => x.OwnerId, y => y.Ignore())
                .ForMember(x => x.Owner, y => y.Ignore())
                .ForMember(x => x.LineItems, y => y.Ignore())
                .ForMember(x => x.CreatedAt, y => y.Ignore())
                .ForMember(x => x.UpdatedAt, y => y.Ignore())
                .ForMember(x => x.CreatedBy, y => y.Ignore())
                .AfterMap((dto, entity) =>
                {
                    entity.Stage = string.IsNullOrWhiteSpace(dto.Stage) ? "Lead" : dto.Stage;
                    entity.Currency = string.IsNullOrWhiteSpace(dto.Currency) ? "USD" : dto.Currency.ToUpperInvariant();
                    entity.AccountId = Guid.TryParse(dto.AccountId, out var accGuid) ? accGuid : null;
                    entity.ContactId = Guid.TryParse(dto.ContactId, out var conGuid) ? conGuid : null;
                    entity.OwnerId = Guid.TryParse(dto.OwnerId, out var ownGuid) ? ownGuid : null;
                });

            CreateMap<Deal, DealDTO>()
                .ForMember(x => x.AccountName, y => y.MapFrom(s => s.Account != null ? s.Account.Name : null))
                .ForMember(x => x.ContactName, y => y.MapFrom(s => s.Contact != null ? s.Contact.Name : null))
                .ForMember(x => x.OwnerName, y => y.MapFrom(s => s.Owner != null ? s.Owner.Name : null));
        }
    }
}
