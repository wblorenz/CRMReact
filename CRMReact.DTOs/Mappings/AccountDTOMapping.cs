using AutoMapper;
using CRMReact.Domain.Accounts.Entities;
using System;

namespace CRMReact.DTOs.Mappings
{
    public class AccountDTOMapping : Profile
    {
        public AccountDTOMapping()
        {
            CreateMap<AccountDTO, Account>()
                .ForMember(x => x.Id, y => y.Ignore())
                .ForMember(x => x.OwnerId, y => y.Ignore())
                .ForMember(x => x.Owner, y => y.Ignore())
                .ForMember(x => x.Contacts, y => y.Ignore())
                .ForMember(x => x.CreatedAt, y => y.Ignore())
                .ForMember(x => x.UpdatedAt, y => y.Ignore())
                .ForMember(x => x.CreatedBy, y => y.Ignore())
                .AfterMap((dto, entity) =>
                {
                    if (Guid.TryParse(dto.Id, out var guid))
                    {
                        entity.Id = guid;
                    }
                    entity.Status = string.IsNullOrWhiteSpace(dto.Status) ? "Prospect" : dto.Status;
                    entity.OwnerId = Guid.TryParse(dto.OwnerId, out var ownerGuid) ? ownerGuid : null;
                });

            CreateMap<Account, AccountDTO>()
                .ForMember(x => x.OwnerName, y => y.MapFrom(s => s.Owner != null ? s.Owner.Name : null))
                .ForMember(x => x.ContactCount, y => y.MapFrom(s => s.Contacts != null ? s.Contacts.Count : 0));
        }
    }
}
